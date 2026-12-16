import { NextResponse } from "next/server"
import { createClient } from "@supabase/supabase-js"
import { syncExchangeRate } from "@/lib/actions/exchange-rate"
import type { Database } from "@/lib/database/supabase/database.types"

export const dynamic = "force-dynamic"

const RETENTION_DAYS = 30

async function cleanupOldExchangeRates(params: {
  currencyCode: string
  city: string
  unit: string
  keepId: string
  retentionDays: number
}) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey) return

  const supabase = createClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  })

  const cutoffIso = new Date(
    Date.now() - params.retentionDays * 24 * 60 * 60 * 1000
  ).toISOString()

  const { error } = await supabase
    .from("exchange_rates")
    .delete()
    .eq("currency_code", params.currencyCode)
    .eq("city", params.city)
    .eq("unit", params.unit)
    .lt("fetched_at", cutoffIso)
    .neq("id", params.keepId)

  if (error) {
    console.error(
      "[exchange-rates/sync] Failed cleaning up old rates:",
      error.message
    )
  }
}

export async function GET(request: Request) {
  try {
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

    // 2. تنفيذ المزامنة وإضافة صف جديد عبر الدالة المشتركة
    const result = await syncExchangeRate({
      currencyCode: "USD",
      city: "damascus",
      unit: "new",
    })

    if (!result.ok) {
      const { status, ...body } = result
      return NextResponse.json(body, { status })
    }

    // 3. حذف السجلات الأقدم من 30 يوماً مع الإبقاء على الصف المضاف حديثاً
    await cleanupOldExchangeRates({
      currencyCode: result.currency_code,
      city: result.city,
      unit: result.unit,
      keepId: result.id,
      retentionDays: RETENTION_DAYS,
    })

    return NextResponse.json({
      ok: true,
      city: result.city,
      currency_code: result.currency_code,
      unit: result.unit,
      buy_rate: result.buy_rate,
      sell_rate: result.sell_rate,
      store_rate: result.store_rate,
      source_updated_at: result.source_updated_at,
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