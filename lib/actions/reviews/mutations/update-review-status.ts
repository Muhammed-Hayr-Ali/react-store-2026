/**
 * @file lib/actions/reviews/mutations/update-review-status.ts
 * @role Approves or rejects a product review. Requires `manage_reviews`.
 * @inputs input: UpdateReviewStatusInput
 * @outputs Promise<ApiResult<
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  updateReviewStatusSchema,
  type UpdateReviewStatusInput,
} from "../schemas"

export async function updateReviewStatus(
  input: UpdateReviewStatusInput
): Promise<ApiResult<{ id: string; is_approved: boolean }>> {
  const validation = updateReviewStatusSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  // الاعتماد/الرفض إجراء إداري بحت: نتحقق منه هنا إضافة إلى RLS
  const denied = await requirePermission(PERMISSIONS.MANAGE_REVIEWS)
  if (denied) return denied

  const { id, is_approved } = validation.data
  const supabase = await createServerClient()

  const { data: updatedReview, error } = await supabase
    .from("product_reviews")
    .update({ is_approved, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id, is_approved")
    .maybeSingle()

  if (error) {
    console.error("[updateReviewStatus] Database update failed", {
      reviewId: id,
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "UPDATE_REVIEW_ERROR" }
  }

  if (!updatedReview) {
    return { success: false, error: "REVIEW_NOT_FOUND" }
  }

  revalidatePath("/", "layout")

  return {
    success: true,
    data: { id: updatedReview.id, is_approved: updatedReview.is_approved },
  }
}
