/**
 * @file lib/actions/brands/mutations/delete-brand.ts
 * @role Deletes a brand with optional orphan image cleanup from the brands storage bucket.
 * @inputs input: BrandIdInput & optional deleteImage?: boolean
 * @outputs Promise<ApiResult<null>>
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
import { brandIdSchema, type BrandIdInput } from "../schemas"

const BRANDS_BUCKET = "brands"

type ApiError = Extract<ApiResult<never>, { success: false }>["error"]

const brandError = (code: string) => getBrandsActionError(code) as ApiError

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

export async function deleteBrand(
  input: BrandIdInput & { deleteImage?: boolean }
): Promise<ApiResult<null>> {
  try {
    const validation = brandIdSchema.safeParse(input)
    if (!validation.success) {
      return {
        success: false,
        error: brandError("VALIDATION_ERROR"),
        fieldErrors: getValidationDetails(validation.error),
      }
    }

    const denied = await requirePermission(PERMISSIONS.MANAGE_BRANDS)
    if (denied) return denied

    const shouldDeleteImage = Boolean(input.deleteImage)
    const supabase = await createServerClient()

    const { data: existingBrand, error: fetchError } = await supabase
      .from("brands")
      .select("id, image_url")
      .eq("id", validation.data.id)
      .maybeSingle<{ id: string; image_url: string | null }>()

    if (fetchError) {
      console.error("[deleteBrand] Database fetch failed", {
        code: fetchError.code,
        message: fetchError.message,
      })
      return { success: false, error: brandError("DELETE_BRAND_ERROR") }
    }

    if (!existingBrand) {
      return { success: false, error: brandError("BRAND_NOT_FOUND") }
    }

    const { data, error } = await supabase
      .from("brands")
      .delete()
      .eq("id", validation.data.id)
      .select("id")
      .maybeSingle<{ id: string }>()

    if (error) {
      console.error("[deleteBrand] Database delete failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: brandError("DELETE_BRAND_ERROR") }
    }

    if (!data) {
      return { success: false, error: brandError("BRAND_NOT_FOUND") }
    }

    if (shouldDeleteImage && existingBrand.image_url) {
      const objectPath = extractBucketObjectPath(
        existingBrand.image_url,
        BRANDS_BUCKET
      )

      if (objectPath) {
        const { data: sharedBrands } = await supabase
          .from("brands")
          .select("id")
          .eq("image_url", existingBrand.image_url)
          .limit(1)

        const isStillUsed = Boolean(sharedBrands && sharedBrands.length > 0)
        if (!isStillUsed) {
          const { error: removeStorageError } = await supabase.storage
            .from(BRANDS_BUCKET)
            .remove([objectPath])

          if (removeStorageError) {
            console.error(
              "[deleteBrand] Failed to delete brand image from storage",
              removeStorageError
            )
          }
        }
      }
    }

    revalidateTag(CACHE_TAG.BRANDS, { expire: 0 })
    revalidatePath("/", "layout")

    return { success: true, data: null }
  } catch {
    return { success: false, error: brandError("UNEXPECTED_ERROR") }
  }
}