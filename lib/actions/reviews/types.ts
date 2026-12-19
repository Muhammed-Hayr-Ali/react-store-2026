/**
 * @file lib/actions/reviews/types.ts
 * @role TypeScript interfaces for product reviews returned by Supabase.
 * @inputs None (types/schemas/re-exports only).
 * @outputs ProductReview, ReviewProductInfo, ReviewWithUser, ReviewsSummary
 */
import type { Tables } from "@/lib/database/supabase/database.types"

export type ProductReview = Tables<"product_reviews">

export type ReviewProductInfo = Pick<
  Tables<"products">,
  "id" | "name" | "slug" | "default_image_url"
>

export type ReviewWithUser = ProductReview & {
  user: Pick<Tables<"profiles">, "first_name" | "last_name" | "avatar"> | null
  product: ReviewProductInfo | null
}

export interface ReviewsSummary {
  total: number
  approved: number
  pending: number
}