import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database/supabase/database.types"
import { syncExchangeRateInputSchema } from "./schema"
import type {
  SyncExchangeRateInput,
  SyncExchangeRateResult,
} from "./types"

export async function syncExchangeRate(
  rawInput: SyncExchangeRateInput = {}
): Promise<SyncExchangeRateResult> {
  const parsedInput = syncExchangeRateInputSchema.safeParse(rawInput)
  if (!parsedInput.success) {
    return {
      ok: false,
      status: 400,
      error: parsedInput.error.issues[0]?.message ?? "Invalid sync parameters",
    }
  }

  const { currencyCode, city, unit } = parsedInput.data

  const missingEnv = [
    !process.env.EXCHANGE_RATE_API_URL && "EXCHANGE_RATE_API_URL",
    !process.env.SP_TODAY_API_KEY && "SP_TODAY_API_KEY",
    !process.env.NEXT_PUBLIC_SUPABASE_URL && "NEXT_PUBLIC_SUPABASE_URL",
    !process.env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
  ].filter(Boolean) as string[]

  if (missingEnv.length > 0) {
    console.error(
      "[syncExchangeRate] Missing env vars:",
      missingEnv.join(", ")
    )
    return {
      ok: false,
      status: 500,
      error: "Missing required environment variables",
      missing: missingEnv,
    }
  }

  const apiUrl = process.env.EXCHANGE_RATE_API_URL!
  const apiKey = process.env.SP_TODAY_API_KEY!
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY!

  const url = new URL(apiUrl)
  if (!url.searchParams.has("unit")) {
    url.searchParams.set("unit", unit)
  }

  const res = await fetch(url.toString(), {
    headers: {
      "X-API-Key": apiKey,
    },
    cache: "no-store",
  })

  if (!res.ok) {
    return {
      ok: false,
      status: 502,
      error: `Upstream API error: ${res.status}`,
    }
  }

  const payload = await res.json()

  const cityFromMap =
    payload?.data?.currency?.cities?.[city] ??
    payload?.data?.cities?.[city] ??
    payload?.currency?.cities?.[city]

  const ratesList = Array.isArray(payload)
    ? payload
    : Array.isArray(payload?.data)
      ? payload.data
      : []

  const cityFromList = ratesList.find((item: Record<string, unknown>) =>
    String(item?.city ?? item?.governorate ?? item?.region ?? "")
      .toLowerCase()
      .includes(city)
  )

  const targetRate = cityFromMap ?? cityFromList

  const buyRate = Number(targetRate?.buy ?? targetRate?.buy_rate ?? 0)
  const sellRate = Number(targetRate?.sell ?? targetRate?.sell_rate ?? 0)

  if (!buyRate && !sellRate) {
    return {
      ok: false,
      status: 422,
      error: "Invalid exchange rate payload",
    }
  }

  const rawUpdatedAt =
    payload?.data?.currency?.updated_at ??
    payload?.data?.updated_at ??
    targetRate?.updated_at ??
    payload?.updated_at

  const parsedDate =
    typeof rawUpdatedAt === "string" || typeof rawUpdatedAt === "number"
      ? new Date(rawUpdatedAt)
      : null

  const sourceUpdatedAt =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : null

  const effectiveRate = sellRate || buyRate
  const storeRate = Math.ceil(effectiveRate)

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })

  const { data: insertedRow, error: insertError } = await supabase
    .from("exchange_rates")
    .insert({
      currency_code: currencyCode,
      city,
      unit,
      raw_buy: buyRate,
      raw_sell: sellRate,
      store_rate: storeRate,
      source_updated_at: sourceUpdatedAt,
    })
    .select("id, store_rate")
    .single()

  if (insertError || !insertedRow) {
    return {
      ok: false,
      status: 500,
      error: insertError?.message ?? "Failed to insert exchange rate",
    }
  }

  return {
    ok: true,
    id: insertedRow.id,
    city,
    currency_code: currencyCode,
    unit,
    buy_rate: buyRate,
    sell_rate: sellRate,
    store_rate: insertedRow.store_rate ?? storeRate,
    source_updated_at: sourceUpdatedAt,
  }
}