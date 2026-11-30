/**
 * @file lib/actions/promo-banners/mutations/delete-promo-banner.ts
 * @role Implements deletePromoBanner (promo-banners domain).
 * @inputs input: PromoBannerIdInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import { PERMISSIONS, hasPermission } from "@/lib/actions/role"
import { getValidationDetails } from "@/lib/actions/validation"
import type { ApiResult } from "@/lib/actions/types/utils"
import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"

import { promoBannerIdSchema, type PromoBannerIdInput } from "../schemas"

export async function deletePromoBanner(
  input: PromoBannerIdInput
): Promise<ApiResult<null>> {
  const canManage = await hasPermission(PERMISSIONS.MANAGE_PROMO_BANNERS)
  if (!canManage) {
    return { success: false, error: "PROMO_BANNERS_PERMISSION_DENIED" }
  }

  const validation = promoBannerIdSchema.safeParse(input)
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
    .delete()
    .eq("id", validation.data.id)
    .select("id")
    .maybeSingle()

  if (error) {
    return {
      success: false,
      error: "DELETE_PROMO_BANNER_ERROR",
    }
  }

  if (!data) {
    return { success: false, error: "PROMO_BANNER_NOT_FOUND" }
  }

  revalidateTag(CACHE_TAG.PROMO_BANNERS, { expire: 0 })
  revalidatePath("/", "layout")

  return { success: true, data: null }
}
