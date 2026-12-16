/**
 * @file lib/actions/categories/mutations/delete-category.ts
 * @role Deletes a category with optional orphan image cleanup from the categories storage bucket.
 * @inputs input: CategoryIdInput & optional deleteImage?: boolean
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { categoryIdSchema, type CategoryIdInput } from "../schemas"
import { CACHE_TAG } from "@/lib/config/app_config"

const CATEGORIES_BUCKET = "categories"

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

export async function deleteCategory(
  input: CategoryIdInput & { deleteImage?: boolean }
): Promise<ApiResult<null>> {
  const validation = categoryIdSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission(PERMISSIONS.MANAGE_CATEGORIES)
  if (denied) return denied

  const shouldDeleteImage = Boolean(input.deleteImage)
  const supabase = await createServerClient()

  const { data: existingCategory, error: fetchError } = await supabase
    .from("categories")
    .select("id, image_url")
    .eq("id", validation.data.id)
    .maybeSingle()

  if (fetchError) {
    console.error("[deleteCategory] Database fetch failed", {
      code: fetchError.code,
      message: fetchError.message,
    })
    return { success: false, error: "DELETE_CATEGORY_ERROR" }
  }

  if (!existingCategory) {
    return { success: false, error: "CATEGORY_NOT_FOUND" }
  }

  const { data, error } = await supabase
    .from("categories")
    .delete()
    .eq("id", validation.data.id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[deleteCategory] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DELETE_CATEGORY_ERROR" }
  }

  if (!data) {
    return { success: false, error: "CATEGORY_NOT_FOUND" }
  }

  if (shouldDeleteImage && existingCategory.image_url) {
    const objectPath = extractBucketObjectPath(
      existingCategory.image_url,
      CATEGORIES_BUCKET
    )

    if (objectPath) {
      const { data: sharedCategories } = await supabase
        .from("categories")
        .select("id")
        .eq("image_url", existingCategory.image_url)
        .limit(1)

      const isStillUsed = Boolean(
        sharedCategories && sharedCategories.length > 0
      )
      if (!isStillUsed) {
        const { error: removeStorageError } = await supabase.storage
          .from(CATEGORIES_BUCKET)
          .remove([objectPath])

        if (removeStorageError) {
          console.error(
            "[deleteCategory] Failed to delete category image from storage",
            removeStorageError
          )
        }
      }
    }
  }

  revalidateTag(CACHE_TAG.CATEGORIES, { expire: 0 })
  revalidatePath("/", "layout")

  return { success: true, data: null }
}