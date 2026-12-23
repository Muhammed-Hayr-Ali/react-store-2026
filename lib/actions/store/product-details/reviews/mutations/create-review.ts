/**
 * @file lib/actions/store/product-details/reviews/mutations/create-review.ts
 * @role Creates a new product review for authenticated users and notifies admins
 *       without blocking review creation.
 * @inputs input: CreateReviewInput
 * @outputs Promise<ApiResult<{ id: string }>>
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
import { getCurrentUser } from "@/lib/actions/users/queries/get-current-user"
import { revalidatePath } from "next/cache"

export interface CreateReviewInput {
  productId: string
  rating: number
  content?: string | null
}

export async function createReview(
  input: CreateReviewInput
): Promise<ApiResult<{ id: string }>> {
  const { productId, rating, content } = input

  if (!productId || typeof productId !== "string") {
    return {
      success: false,
      error: "INVALID_PRODUCT_ID",
      fieldErrors: { database: ["Product ID is required."] },
    }
  }

  if (rating < 1 || rating > 5) {
    return {
      success: false,
      error: "INVALID_RATING",
      fieldErrors: { database: ["Rating must be between 1 and 5."] },
    }
  }

  // 1. التحقق من تسجيل الدخول والمستخدم الحالي
  const userResult = await getCurrentUser()
  if (!userResult.success || !userResult.data) {
    return { success: false, error: "UNAUTHORIZED" }
  }

  const currentUser = userResult.data
  const supabase = await createServerClient()

  // 2. التحقق مما إذا كان المستخدم قد قام بتقييم هذا المنتج مسبقاً لمنع التكرار
  const { data: existingReview } = await supabase
    .from("product_reviews")
    .select("id")
    .eq("product_id", productId)
    .eq("user_id", currentUser.id)
    .maybeSingle()

  if (existingReview) {
    return {
      success: false,
      error: "REVIEW_ALREADY_EXISTS",
      fieldErrors: { database: ["You have already reviewed this product."] },
    }
  }

  // 3. إدراج التقييم الجديد في قاعدة البيانات
  // يبدأ التقييم دائماً بحالة «قيد المراجعة»، وسياسة RLS + trigger
  // prevent_review_approval_tampering يمنعان الكاتب من اعتماده بنفسه.
  const { data: insertedReview, error: insertError } = await supabase
    .from("product_reviews")
    .insert({
      product_id: productId,
      user_id: currentUser.id,
      rating,
      content: content?.trim() ?? "",
      is_approved: false,
    })
    .select("id")
    .single()

  if (insertError || !insertedReview) {
    if (
      insertError?.code === "23505" &&
      insertError.message.includes("product_reviews_product_user_unique_idx")
    ) {
      return {
        success: false,
        error: "REVIEW_ALREADY_EXISTS",
        fieldErrors: { database: ["You have already reviewed this product."] },
      }
    }

    console.error("[createReview] Database insert failed", {
      productId,
      userId: currentUser.id,
      code: insertError?.code,
      message: insertError?.message,
    })
    return {
      success: false,
      error: "CREATE_REVIEW_ERROR",
      fieldErrors: { database: ["Failed to create review."] },
    }
  }

  // 4. إرسال تنبيه للإدارة بوجود تقييم جديد بانتظار المراجعة دون تعطيل العملية
  try {
    const { data: productRow } = await supabase
      .from("products")
      .select("name")
      .eq("id", productId)
      .maybeSingle()

    const customerName =
      `${currentUser.first_name ?? ""} ${currentUser.last_name ?? ""}`.trim() ||
      currentUser.email ||
      "عميل"

    const notifyResult = await notifyAdmins({
      type: "new_review",
      titleKey: "NEW_REVIEW_TITLE",
      bodyKey: "NEW_REVIEW_BODY",
      metadata: {
        review_id: insertedReview.id,
        product_id: productId,
        product_name: productRow?.name ?? "",
        customer_name: customerName,
        rating,
      },
      link: `/dashboard/reviews`,
    })

    if (!notifyResult.success) {
      console.error("[createReview] Admin notification failed", {
        reviewId: insertedReview.id,
        error: notifyResult.error,
        fieldErrors: notifyResult.fieldErrors,
      })
    }
  } catch (notifyError) {
    console.error("[createReview] Admin notification threw unexpectedly", {
      reviewId: insertedReview.id,
      notifyError,
    })
  }

  revalidatePath("/", "layout")
  return { success: true, data: { id: insertedReview.id } }
}