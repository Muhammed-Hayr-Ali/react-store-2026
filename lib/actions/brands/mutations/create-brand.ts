/**
 * @file lib/actions/brands/mutations/create-brand.ts
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"
import { CACHE_TAG } from "@/lib/config/app_config"

import { getValidationDetails } from "../../validation"
import { getBrandsActionError } from "../errors"
import { brandSchema, type BrandFormValues } from "../schemas"
import type { BrandRecord } from "../types"

type ApiError = Extract<ApiResult<never>, { success: false }>["error"]

const brandError = (code: string) => getBrandsActionError(code) as ApiError

export async function createBrand(
  input: BrandFormValues
): Promise<ApiResult<BrandRecord>> {
  try {
    const validation = brandSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error: brandError("VALIDATION_ERROR"),
        fieldErrors: getValidationDetails(validation.error),
      }
    }

    const denied = await requirePermission(PERMISSIONS.MANAGE_BRANDS)
    if (denied) return denied

    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("brands")
      .insert({
        ...validation.data,
        image_url: validation.data.image_url || null,
      })
      .select("*")
      .single<BrandRecord>()

    if (error) {
      if (error.code === "23505" && error.message.toLowerCase().includes("slug")) {
        return { success: false, error: brandError("BRAND_SLUG_ALREADY_EXISTS") }
      }
      return { success: false, error: brandError("CREATE_BRAND_ERROR") }
    }

    revalidateTag(CACHE_TAG.BRANDS, { expire: 0 })
    revalidatePath("/", "layout")

    return { success: true, data }
  } catch {
    return { success: false, error: brandError("UNEXPECTED_ERROR") }
  }
}