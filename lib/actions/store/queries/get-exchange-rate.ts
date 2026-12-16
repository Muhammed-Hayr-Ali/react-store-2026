/**
 * @file lib/actions/store/queries/get-exchange-rate.ts
 * @role Implements `getStoreExchangeRate` for the store domain.
 * @inputs currencyCode: string = "USD", unit: string = "new", city: string = "damascus"
 * @outputs Promise<ApiResult<ExchangeRateRow | null>>
 */
import { cache } from "react"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { Tables } from "@/lib/database/supabase/database.types"
import { createServerClient } from "@/lib/database/supabase/server"

export type ExchangeRateRow = Tables<"exchange_rates">

export const getStoreExchangeRate = cache(
  async (
    currencyCode: string = "USD",
    unit: string = "new",
    city: string = "damascus"
  ): Promise<ApiResult<ExchangeRateRow | null>> => {
    const normalizedCode = currencyCode.trim().toUpperCase() || "USD"
    const normalizedUnit = unit.trim().toLowerCase() || "new"
    const normalizedCity = city.trim().toLowerCase() || "damascus"

    try {
      const supabase = await createServerClient()

      const { data, error } = await supabase
        .from("exchange_rates")
        .select(
          "id, currency_code, city, unit, raw_buy, raw_sell, store_rate, source_updated_at, fetched_at, updated_at"
        )
        .eq("currency_code", normalizedCode)
        .eq("unit", normalizedUnit)
        .eq("city", normalizedCity)
        // لا يوجد قيد تفرّد، فنأخذ أحدث صف مع ترتيب ثانوي بـ fetched_at لضمان الثبات
        .order("updated_at", { ascending: false })
        .order("fetched_at", { ascending: false })
        .limit(1)
        .maybeSingle()

      if (error) {
        console.error("[getStoreExchangeRate] database query failed", {
          code: error.code,
          message: error.message,
        })
        return { success: false, error: "GET_EXCHANGE_RATE_ERROR" }
      }

      // عدم وجود صف ليس خطأً: الشريط يختفي فقط
      return { success: true, data: data ?? null }
    } catch (error) {
      console.error("[getStoreExchangeRate] Unexpected error", error)
      return { success: false, error: "GET_EXCHANGE_RATE_ERROR" }
    }
  }
)