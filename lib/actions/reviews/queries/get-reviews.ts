/**
 * @file lib/actions/reviews/queries/get-reviews.ts
 * @role Retrieves reviews in display order with optional management filters.
 * @inputs input: GetReviewsInput = {}
 * @outputs Promise<ApiResult<ReviewWithUser[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { hasPermission } from "@/lib/actions/role/permission-checker"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { getReviewsSchema, type GetReviewsInput } from "../schemas"
import type { ReviewWithUser } from "../types"

export async function getReviews(
  input: GetReviewsInput = {}
): Promise<ApiResult<ReviewWithUser[]>> {
  const validation = getReviewsSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const canRead = await hasPermission([
    PERMISSIONS.MANAGE_REVIEWS,
    PERMISSIONS.READ_REVIEWS,
    PERMISSIONS.VIEW_REVIEWS_DASHBOARD,
  ])
  if (!canRead) {
    return { success: false, error: "PERMISSION_DENIED" }
  }

  const { includePending, productId } = validation.data

  const supabase = await createServerClient()

  // تعديل الأعمدة المطلوبة لتطابق جدول profiles وجدول products في قاعدة البيانات
  let query = supabase
    .from("product_reviews")
    .select(
      `
      *,
      user:user_id (
        first_name,
        last_name,
        avatar
      ),
      product:products!product_reviews_product_id_fkey (
        id,
        name,
        slug,
        default_image_url
      )
    `
    )
    .order("created_at", { ascending: false })

  if (!includePending) {
    query = query.eq("is_approved", true)
  }

  if (productId) {
    query = query.eq("product_id", productId)
  }

  const { data, error } = await query
  if (error) {
    console.error("[getReviews] Database query failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "GET_REVIEWS_ERROR" }
  }

  return { success: true, data: (data ?? []) as ReviewWithUser[] }
}