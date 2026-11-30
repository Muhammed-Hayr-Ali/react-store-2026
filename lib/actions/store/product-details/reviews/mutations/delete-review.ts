/**
 * @file lib/actions/store/product-details/reviews/mutations/delete-review.ts
 * @role Deletes an existing product review.
 * @inputs reviewId: string
 * @outputs Promise<ApiResult<
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { revalidatePath } from "next/cache"

export async function deleteReview(
  reviewId: string
): Promise<ApiResult<{ id: string }>> {
  if (!reviewId || typeof reviewId !== "string") {
    return {
      success: false,
      error: "INVALID_REVIEW_ID",
      fieldErrors: { database: ["Review ID is required."] },
    }
  }

  // 1. التحقق من تسجيل الدخول والمستخدم الحالي
  const userResult = await getCurrentUser()
  if (!userResult.success || !userResult.data) {
    return { success: false, error: "UNAUTHORIZED" }
  }

  const supabase = await createServerClient()

  // 2. التحقق من وجود التعليق فقط قبل الحذف
  const { data: existingReview, error: fetchError } = await supabase
    .from("product_reviews")
    .select("id")
    .eq("id", reviewId)
    .maybeSingle()

  if (fetchError || !existingReview) {
    return {
      success: false,
      error: "REVIEW_NOT_FOUND",
      fieldErrors: { database: ["Review not found."] },
    }
  }

  // 3. تنفيذ الحذف مباشرة (معتمداً على سياسات RLS في قاعدة البيانات)
  const { error: deleteError } = await supabase
    .from("product_reviews")
    .delete()
    .eq("id", reviewId)

  if (deleteError) {
    console.error("[deleteReview] Database delete failed", {
      reviewId,
      code: deleteError.code,
      message: deleteError.message,
    })
    return { success: false, error: "DELETE_REVIEW_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data: { id: reviewId } }
}