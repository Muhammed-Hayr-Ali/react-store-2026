/**
 * @file lib/actions/brands/queries/get-brands-summary.ts
 * @role Retrieves aggregate counts for the brands dashboard summary.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<BrandsSummary>>
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getBrandsActionError } from "../errors"
import type { BrandsSummary } from "../types"

type ApiError = Extract<ApiResult<never>, { success: false }>["error"]

const brandError = (code: string) => getBrandsActionError(code) as ApiError

export async function getBrandsSummary(): Promise<ApiResult<BrandsSummary>> {
  try {
    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("brands")
      .select("is_active")
      .returns<Array<{ is_active: boolean | null }>>()

    if (error) {
      console.error("[get-brands-summary] database query failed", {
        code: error.code,
        message: error.message,
      })

      return {
        success: false,
        error: brandError("GET_BRANDS_ERROR"),
      }
    }

    const brands = data ?? []
    const active = brands.filter((brand) => brand.is_active).length

    return {
      success: true,
      data: {
        total: brands.length,
        active,
        inactive: brands.length - active,
      },
    }
  } catch {
    return {
      success: false,
      error: brandError("UNEXPECTED_ERROR"),
    }
  }
}