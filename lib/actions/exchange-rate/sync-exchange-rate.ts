import { createClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database/supabase/database.types"
import { syncExchangeRateInputSchema } from "./schema"
import type {
  SyncExchangeRateInput,
  SyncExchangeRateResult,
} from "./types"

type ExchangeRateInsert =
  Database["public"]["Tables"]["exchange_rates"]["Insert"]

const FETCH_TIMEOUT_MS = 10_000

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

  const apiUrl = process.env.EXCHANGE_RATE_API_URL?.trim()
  const apiKey = process.env.SP_TODAY_API_KEY?.trim()
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()

  const missingEnv = [
    !apiUrl && "EXCHANGE_RATE_API_URL",
    !apiKey && "SP_TODAY_API_KEY",
    !supabaseUrl && "NEXT_PUBLIC_SUPABASE_URL",
    !serviceRoleKey && "SUPABASE_SERVICE_ROLE_KEY",
  ].filter((name): name is string => Boolean(name))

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

  const url = new URL(apiUrl!)
  if (!url.searchParams.has("unit")) {
    url.searchParams.set("unit", unit)
  }

  let res: Response
  try {
    res = await fetch(url.toString(), {
      headers: {
        "X-API-Key": apiKey!,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    })
  } catch (error) {
    console.error("[syncExchangeRate] Upstream fetch failed:", error)
    return {
      ok: false,
      status: 502,
      error: "Failed to reach exchange rate API",
    }
  }

  if (!res.ok) {
    return {
      ok: false,
      status: 502,
      error: `Upstream API error: ${res.status}`,
    }
  }

  let payload: unknown
  try {
    payload = await res.json()
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Invalid JSON response from exchange rate API",
    }
  }

  const recordPayload =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null
  const dataObj =
    recordPayload?.data && typeof recordPayload.data === "object"
      ? (recordPayload.data as Record<string, unknown>)
      : null
  const currencyObj =
    (dataObj?.currency && typeof dataObj.currency === "object"
      ? (dataObj.currency as Record<string, unknown>)
      : null) ??
    (recordPayload?.currency && typeof recordPayload.currency === "object"
      ? (recordPayload.currency as Record<string, unknown>)
      : null)

  const cityKey = city.toLowerCase()
  const citiesMap =
    (currencyObj?.cities && typeof currencyObj.cities === "object"
      ? (currencyObj.cities as Record<string, unknown>)
      : null) ??
    (dataObj?.cities && typeof dataObj.cities === "object"
      ? (dataObj.cities as Record<string, unknown>)
      : null)

  const cityFromMap =
    citiesMap && citiesMap[cityKey] && typeof citiesMap[cityKey] === "object"
      ? (citiesMap[cityKey] as Record<string, unknown>)
      : null

  const ratesList = Array.isArray(payload)
    ? payload
    : Array.isArray(dataObj)
      ? dataObj
      : []

  const cityFromList =
    ratesList.find((item): item is Record<string, unknown> => {
      if (!item || typeof item !== "object") return false
      const row = item as Record<string, unknown>
      const label = String(row.city ?? row.governorate ?? row.region ?? "")
        .trim()
        .toLowerCase()
      return label.includes(cityKey)
    }) ?? null

  const targetRate = cityFromMap ?? cityFromList

  const rawBuy = Number(targetRate?.buy ?? targetRate?.buy_rate ?? 0)
  const rawSell = Number(targetRate?.sell ?? targetRate?.sell_rate ?? 0)
  const buyRate = Number.isFinite(rawBuy) ? rawBuy : 0
  const sellRate = Number.isFinite(rawSell) ? rawSell : 0

  if (buyRate <= 0 && sellRate <= 0) {
    return {
      ok: false,
      status: 422,
      error: "Invalid exchange rate payload",
    }
  }

  const rawUpdatedAt =
    currencyObj?.updated_at ??
    dataObj?.updated_at ??
    targetRate?.updated_at ??
    recordPayload?.updated_at

  const parsedDate =
    typeof rawUpdatedAt === "string" || typeof rawUpdatedAt === "number"
      ? new Date(rawUpdatedAt)
      : null

  const sourceUpdatedAt =
    parsedDate && !Number.isNaN(parsedDate.getTime())
      ? parsedDate.toISOString()
      : null

  const effectiveRate = sellRate > 0 ? sellRate : buyRate
  const storeRate = Math.ceil(effectiveRate)

  const supabase = createClient<Database>(supabaseUrl!, serviceRoleKey!, {
    auth: { persistSession: false },
  })

  const insertRow: ExchangeRateInsert = {
    currency_code: currencyCode,
    city,
    unit,
    raw_buy: buyRate,
    raw_sell: sellRate,
    source_updated_at: sourceUpdatedAt,
  }

  const { data: insertedRow, error: insertError } = await supabase
    .from("exchange_rates")
    .insert(insertRow)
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