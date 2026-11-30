/**
 * @file lib/actions/reviews/mutations/delete-review.ts
 * @role Deletes a product review after checking permissions.
 * @inputs id: string
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

export async function deleteReview(id: string): Promise<ApiResult<null>> {
  const denied = await requirePermission([
    PERMISSIONS.MANAGE_REVIEWS,
    PERMISSIONS.DELETE_REVIEW,
  ])
  if (denied) return denied

  if (!id) {
    return { success: false, error: "VALIDATION_ERROR" }
  }

  const supabase = await createServerClient()

  // 2. حذف التعليق
  const { error } = await supabase
    .from("product_reviews")
    .delete()
    .eq("id", id)

  if (error) {
    console.error("[deleteReview] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DELETE_REVIEW_ERROR" }
  }

  // 3. تحديث الكاش لتختفي المراجعة من المتجر ولوحة التحكم
  revalidatePath("/", "layout")
  
  return { success: true, data: null }
}