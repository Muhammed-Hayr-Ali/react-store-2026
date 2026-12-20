/**
 * @file lib/actions/brands/queries/get-brands.ts
 * @role Retrieves brands in display order with optional management filters.
 * @inputs input: GetBrandsInput = {}
 * @outputs Promise<ApiResult<BrandRecord[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { getBrandsActionError } from "../errors"
import { getBrandsSchema, type GetBrandsInput } from "../schemas"
import type { BrandRecord } from "../types"

type ApiError = Extract<ApiResult<never>, { success: false }>["error"]

const brandError = (code: string) => getBrandsActionError(code) as ApiError

export async function getBrands(
  input: GetBrandsInput = {}
): Promise<ApiResult<BrandRecord[]>> {
  try {
    const validation = getBrandsSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error: brandError("VALIDATION_ERROR"),
        fieldErrors: getValidationDetails(validation.error),
      }
    }

    const { includeInactive } = validation.data

    const supabase = await createServerClient()
    let query = supabase
      .from("brands")
      .select("*")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })

    if (!includeInactive) {
      query = query.eq("is_active", true)
    }

    const { data, error } = await query.returns<BrandRecord[]>()

    if (error) {
      console.error("[get-brands] database query failed", {
        code: error.code,
        message: error.message,
      })

      return {
        success: false,
        error: brandError("GET_BRANDS_ERROR"),
      }
    }

    return { success: true, data: data ?? [] }
  } catch {
    return {
      success: false,
      error: brandError("UNEXPECTED_ERROR"),
    }
  }
}