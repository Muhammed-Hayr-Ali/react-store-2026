/**
 * @file lib/actions/categories/mutations/create-category.ts
 * @role Creates a category after permission, input, and hierarchy checks.
 * @inputs input: CategoryInput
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
import { categoryFormSchema, type CategoryInput } from "../schemas"
import type { Category } from "../types"
import { CACHE_TAG } from "@/lib/config/app_config"

export async function createCategory(
  input: CategoryInput
): Promise<ApiResult<Category>> {
  const validation = categoryFormSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission(PERMISSIONS.MANAGE_CATEGORIES)
  if (denied) return denied

  const supabase = await createServerClient()
  const parentValidation = await validateCategoryParent(
    supabase,
    validation.data.parent_id
  )
  if (!parentValidation.success) return parentValidation

  const { data, error } = await supabase
    .from("categories")
    .insert({
      ...validation.data,
      image_url: validation.data.image_url || null,
    })
    .select("*")
    .single()

  if (error) {
    console.error("[createCategory] Database insert failed", {
      code: error.code,
      message: error.message,
    })

    if (
      error.code === "23505" &&
      error.message.toLowerCase().includes("slug")
    ) {
      return { success: false, error: "CATEGORY_SLUG_ALREADY_EXISTS" }
    }

    return { success: false, error: "CREATE_CATEGORY_ERROR" }
  }


  revalidateTag(CACHE_TAG.CATEGORIES, { expire: 0 })
  revalidatePath("/", "layout")
  
  return { success: true, data }
}
