/**
 * @file lib/actions/promo-banners/mutations/create-promo-banner.ts
 * @role Implements createPromoBanner (promo-banners domain).
 * @inputs input: CreatePromoBannerInput
 * @outputs Promise<ApiResult<PromoBanner>>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { PERMISSIONS, hasPermission } from "@/lib/actions/role"
import { getValidationDetails } from "@/lib/actions/validation"
import type { ApiResult } from "@/lib/actions/types/utils"
import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"

import { createPromoBannerSchema, type CreatePromoBannerInput } from "../schemas"
import type { PromoBanner } from "../types"

export async function createPromoBanner(
  input: CreatePromoBannerInput
): Promise<ApiResult<PromoBanner>> {
  const canManage = await hasPermission(PERMISSIONS.MANAGE_PROMO_BANNERS)
  if (!canManage) {
    return { success: false, error: "PROMO_BANNERS_PERMISSION_DENIED" }
  }

  const validation = createPromoBannerSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("promo_banners")
    .insert(validation.data)
    .select("*")
    .single()

  if (error) {
    return {
      success: false,
      error: "CREATE_PROMO_BANNER_ERROR",
    }
  }

  revalidateTag(CACHE_TAG.PROMO_BANNERS, { expire: 0 })
  revalidatePath("/", "layout")

  return { success: true, data }
}
