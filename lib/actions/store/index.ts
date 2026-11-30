/**
 * @file lib/actions/store/index.ts
 * @role Public barrel for the store domain.
 * @inputs None (types/schemas/re-exports only).
 * @outputs getStorefrontProducts, searchProducts, getFeaturedProducts, getLatestProducts, getProductDetails, createReview, updateReview, deleteReview
 */
// ── Product listings & search ────────────────────────────────────────────────
export { getStorefrontProducts } from "./storefront-products/get-storefront-products"
export { searchProducts } from "./storefront-products/search-products"
export type { ProductSort } from "./storefront-products/schemas"
export type { StorefrontProductsPage } from "./storefront-products/types"

// ── Featured / latest ────────────────────────────────────────────────────────
export { getFeaturedProducts } from "./get-featured-products/get-featured-products"
export type {
  FeaturedProductItem,
  FeaturedProductVariant,
} from "./get-featured-products/types"
export { getLatestProducts } from "./get-latest-products/get-latest-products"
export type {
  LatestProductsItem,
  LatestProductsVariant,
} from "./get-latest-products/types"

// ── Product details ──────────────────────────────────────────────────────────
export { getProductDetails } from "./product-details/get-product-details"
export type {
  BrandDetail,
  CategoryDetail,
  FullProductDetails,
  ProductVariantDetail,
} from "./product-details/types"

// ── Product reviews (storefront) ─────────────────────────────────────────────
export { createReview } from "./product-details/reviews/mutations/create-review"
export { updateReview } from "./product-details/reviews/mutations/update-review"
export { deleteReview } from "./product-details/reviews/mutations/delete-review"
export { getProductReviews } from "./product-details/reviews/queries/get-product-reviews"
export type {
  ProductReviewItem,
  ProductReviewsResult,
  ProductReviewsSummary,
  RatingBreakdownItem,
  ReviewerProfile,
} from "./product-details/reviews/queries/get-product-reviews"

// ── Categories ───────────────────────────────────────────────────────────────
export { getAllCategories } from "./get-all-categories/get-all-categories"
export type {
  SimplifiedRootCategory,
  StoreCategoryBase,
  StoreSubcategory,
} from "./get-all-categories/types"
export { getCategoryByFilter } from "./queries/get_category_by_filter"
export { getCategoryBySlug } from "./queries/get_category_by_slug"
export { getCategoryTreeProducts } from "./queries/get_category_tree_products"

// ── Promo banner & exchange rate ─────────────────────────────────────────────
export { getActivePromoBanner } from "./queries/get-active-promo-banner"
export type { ActivePromoBanner } from "./queries/get-active-promo-banner"
export { getStoreExchangeRate } from "./queries/get-exchange-rate"
export type { ExchangeRateRow } from "./queries/get-exchange-rate"
