/**
 * @file lib/actions/reviews/queries/get-reviews-summary.ts
 * @role Retrieves aggregate counts for the reviews dashboard summary.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<ReviewsSummary> >
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { ReviewsSummary } from "../types"

export async function getReviewsSummary(): Promise<
  ApiResult<ReviewsSummary>
> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("product_reviews")
    .select("is_approved")

  if (error) {
    console.error("[get-reviews-summary] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "GET_REVIEWS_ERROR",
    }
  }

  const reviews = data ?? []
  const approved = reviews.filter((review) => review.is_approved).length

  return {
    success: true,
    data: {
      total: reviews.length,
      approved,
      pending: reviews.length - approved,
    },
  }
}