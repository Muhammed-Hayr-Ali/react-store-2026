/**
 * @file lib/actions/reviews/index.ts
 * @role Public barrel for the reviews domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs updateReviewStatus, deleteReview, getReviews, getReviewsSummary, getReviewsPageData, createReviewSchema, getReviewsSchema, updateReviewSchema
 */
// Mutations
export { updateReviewStatus } from "./mutations/update-review-status"
export { deleteReview } from "./mutations/delete-review"

// Queries
export { getReviews } from "./queries/get-reviews"
export { getReviewsSummary } from "./queries/get-reviews-summary"
export { getReviewsPageData } from "./queries/get-reviews-page-data"
export type { ReviewsPageData } from "./queries/get-reviews-page-data"

// Schemas
export {
  getReviewsSchema,
  updateReviewStatusSchema,
} from "./schemas"
export type {
  GetReviewsInput,
  UpdateReviewStatusInput,
} from "./schemas"

// Types
export type { ProductReview, ReviewWithUser, ReviewsSummary } from "./types"
