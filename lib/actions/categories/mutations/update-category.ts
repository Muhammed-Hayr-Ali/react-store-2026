/**
 * @file lib/actions/categories/mutations/update-category.ts
 * @role Replaces a category after permission and hierarchy checks.
 * @inputs input: UpdateCategoryInput
 * @outputs Promise<ApiResult<Category>>
 */
"use server"

import { revalidatePath, revalidateTag } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { validateCategoryParent } from "../helpers"
import { updateCategorySchema, type UpdateCategoryInput } from "../schemas"
import type { Category } from "../types"
import { CACHE_TAG } from "@/lib/config/app_config"

export async function updateCategory(
  input: UpdateCategoryInput
): Promise<ApiResult<Category>> {
  const validation = updateCategorySchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission(PERMISSIONS.MANAGE_CATEGORIES)
  if (denied) return denied

  const { id, ...category } = validation.data

  const supabase = await createServerClient()
  const parentValidation = await validateCategoryParent(
    supabase,
    category.parent_id,
    id
  )
  if (!parentValidation.success) return parentValidation

  const { data, error } = await supabase
    .from("categories")
    .update({
      ...category,
      image_url: category.image_url || null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("*")
    .maybeSingle()

  if (error) {
    console.error("[updateCategory] Database update failed", {
      code: error.code,
      message: error.message,
    })

    if (
      error.code === "23505" &&
      error.message.toLowerCase().includes("slug")
    ) {
      return { success: false, error: "CATEGORY_SLUG_ALREADY_EXISTS" }
    }

    return { success: false, error: "UPDATE_CATEGORY_ERROR" }
  }

  if (!data) {
    return { success: false, error: "CATEGORY_NOT_FOUND" }
  }

  revalidateTag(CACHE_TAG.CATEGORIES, { expire: 0 })
  revalidatePath("/", "layout")

  return { success: true, data }
}
