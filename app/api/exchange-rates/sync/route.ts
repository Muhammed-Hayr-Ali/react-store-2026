import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"

export const dynamic = "force-dynamic"

export async function GET(request: Request) {
  try {
    const missingEnv = [
      !process.env.EXCHANGE_RATE_API_URL && "EXCHANGE_RATE_API_URL",
      !process.env.SP_TODAY_API_KEY && "SP_TODAY_API_KEY",
      !process.env.NEXT_PUBLIC_SUPABASE_URL && "NEXT_PUBLIC_SUPABASE_URL",
      !process.env.SUPABASE_SERVICE_ROLE_KEY && "SUPABASE_SERVICE_ROLE_KEY",
    ].filter(Boolean)

    if (missingEnv.length > 0) {
      console.error(
        "[exchange-rates/sync] Missing env vars:",
        missingEnv.join(", ")
      )
      return NextResponse.json(
        {
          ok: false,
          error: "Missing required environment variables",
          missing: missingEnv,
        },
        { status: 500 }
      )
    }
    // 1. التحقق من مفتاح الحماية الخاص بـ Cron
    //    Vercel يرسل: Authorization: Bearer $CRON_SECRET
    //    إن لم يكن المتغير معرّفاً نفشل مغلقين (500) بدل تخطي الحماية.
    const authHeader = request.headers.get("authorization")
    const cronSecret = process.env.CRON_SECRET

    if (!cronSecret) {
      console.error(
        "[exchange-rates/sync] CRON_SECRET is not configured; refusing to run."
      )
      return NextResponse.json(
        { ok: false, error: "Cron secret is not configured" },
        { status: 500 }
      )
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { ok: false, error: "Unauthorized" },
        { status: 401 }
      )
    }

    // 2. التحقق من متغيرات البيئة المطلوبة
    const apiUrl = process.env.EXCHANGE_RATE_API_URL
    const apiKey = process.env.SP_TODAY_API_KEY
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

    if (!apiUrl || !apiKey || !supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { ok: false, error: "Missing required environment variables" },
        { status: 500 }
      )
    }

    // 3. جلب سعر الصرف من SPToday باستخدام X-API-Key
    const url = new URL(apiUrl)
    if (!url.searchParams.has("unit")) {
      url.searchParams.set("unit", "new")
    }

    const res = await fetch(url.toString(), {
      headers: {
        "X-API-Key": apiKey,
      },
      cache: "no-store",
    })

    if (!res.ok) {
      return NextResponse.json(
        { ok: false, error: `Upstream API error: ${res.status}` },
        { status: 502 }
      )
    }

    const payload = await res.json()

    // 4. استخراج بيانات دمشق ووقت التحديث من المصدر
    const damascusFromCities =
      payload?.data?.currency?.cities?.damascus ??
      payload?.data?.cities?.damascus ??
      payload?.currency?.cities?.damascus

    const ratesList = Array.isArray(payload)
      ? payload
      : Array.isArray(payload?.data)
        ? payload.data
        : []

    const damascusFromList = ratesList.find((item: Record<string, unknown>) =>
      String(item?.city ?? item?.governorate ?? item?.region ?? "")
        .toLowerCase()
        .includes("damascus")
    )

    const damascusRate = damascusFromCities ?? damascusFromList

    const buyRate = Number(damascusRate?.buy ?? damascusRate?.buy_rate ?? 0)
    const sellRate = Number(damascusRate?.sell ?? damascusRate?.sell_rate ?? 0)

    if (!buyRate && !sellRate) {
      return NextResponse.json(
        { ok: false, error: "Invalid exchange rate payload" },
        { status: 422 }
      )
    }

    const rawUpdatedAt =
      payload?.data?.currency?.updated_at ??
      payload?.data?.updated_at ??
      damascusRate?.updated_at ??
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

    // 5. تحديث قاعدة البيانات في Supabase عبر Service Role
    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false },
    })

    const { error: rpcError } = await supabase.rpc("upsert_exchange_rate", {
      p_city: "damascus",
      p_currency: "USD",
      p_buy_rate: buyRate,
      p_sell_rate: sellRate,
      p_store_rate: storeRate,
      p_source_updated_at: sourceUpdatedAt,
    })

    if (rpcError) {
      return NextResponse.json(
        { ok: false, error: rpcError.message },
        { status: 500 }
      )
    }

    return NextResponse.json({
      ok: true,
      city: "damascus",
      buy_rate: buyRate,
      sell_rate: sellRate,
      store_rate: storeRate,
      source_updated_at: sourceUpdatedAt,
    })
  } catch (error) {
    return NextResponse.json(
      {
        ok: false,
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    )
  }
}
