/**
 * @file lib/actions/promo-banners/mutations/delete-promo-banner.ts
 * @role Implements deletePromoBanner (promo-banners domain) with optional orphan image cleanup.
 * @inputs input: PromoBannerIdInput & optional deleteImage?: boolean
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

const PROMO_BANNER_BUCKET = "promo-banners"

function extractBucketObjectPath(
  imageUrl: string | null | undefined,
  bucketName: string
): string | null {
  const trimmed = (imageUrl ?? "").trim()
  if (!trimmed) return null

  const markers = [
    `/storage/v1/object/public/${bucketName}/`,
    `/storage/v1/object/sign/${bucketName}/`,
    `/storage/v1/object/authenticated/${bucketName}/`,
  ]

  for (const marker of markers) {
    const markerIndex = trimmed.indexOf(marker)
    if (markerIndex !== -1) {
      const rawPath = trimmed
        .slice(markerIndex + marker.length)
        .split("?")[0]
        ?.split("#")[0]
      const decoded = rawPath ? decodeURIComponent(rawPath).trim() : ""
      return decoded || null
    }
  }

  // إذا كان المسار مخزّناً كمسار نسبي مباشر داخل الدلو وليس رابطاً خارجياً أو مساراً عاماً
  if (
    !trimmed.startsWith("http://") &&
    !trimmed.startsWith("https://") &&
    !trimmed.startsWith("/")
  ) {
    const cleanPath = trimmed.split("?")[0]?.split("#")[0]?.trim()
    return cleanPath || null
  }

  return null
}

export async function deletePromoBanner(
  input: PromoBannerIdInput & { deleteImage?: boolean }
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

  const shouldDeleteImage = Boolean(input.deleteImage)
  const supabase = await createServerClient()

  const { data: existingBanner, error: fetchError } = await supabase
    .from("promo_banners")
    .select("id, image_url")
    .eq("id", validation.data.id)
    .maybeSingle()

  if (fetchError) {
    return {
      success: false,
      error: "DELETE_PROMO_BANNER_ERROR",
    }
  }

  if (!existingBanner) {
    return { success: false, error: "PROMO_BANNER_NOT_FOUND" }
  }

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

  if (shouldDeleteImage && existingBanner.image_url) {
    const objectPath = extractBucketObjectPath(
      existingBanner.image_url,
      PROMO_BANNER_BUCKET
    )

    if (objectPath) {
      const { data: sharedBanners } = await supabase
        .from("promo_banners")
        .select("id")
        .eq("image_url", existingBanner.image_url)
        .limit(1)

      const isStillUsed = Boolean(sharedBanners && sharedBanners.length > 0)
      if (!isStillUsed) {
        const { error: removeStorageError } = await supabase.storage
          .from(PROMO_BANNER_BUCKET)
          .remove([objectPath])

        if (removeStorageError) {
          console.error(
            "Failed to delete promo banner image from storage:",
            removeStorageError
          )
        }
      }
    }
  }

  revalidateTag(CACHE_TAG.PROMO_BANNERS, { expire: 0 })
  revalidatePath("/", "layout")

  return { success: true, data: null }
}