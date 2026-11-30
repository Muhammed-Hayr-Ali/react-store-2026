/**
 * @file lib/actions/categories/mutations/delete-category.ts
 * @role Deletes a category and lets the database detach its children.
 * @inputs input: CategoryIdInput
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

export async function deleteCategory(
  input: CategoryIdInput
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

  const supabase = await createServerClient()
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


  revalidateTag(CACHE_TAG.CATEGORIES, { expire: 0 })
  revalidatePath("/", "layout")
  
  return { success: true, data: null }
}
