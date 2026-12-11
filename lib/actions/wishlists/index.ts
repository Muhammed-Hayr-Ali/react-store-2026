/**
 * @file lib/actions/wishlists/index.ts
 * @role Public barrel exports for wishlist schemas, types, queries, and mutations.
 */

export { wishlistSchema, type WishlistInput } from "./schemas"
export type {
  WishlistRow,
  WishlistInsert,
  WishlistUpdate,
  WishlistProductSummary,
  WishlistItemWithProduct,
} from "./types"

export { getWishlistProductIds } from "./queries/get-wishlist-product-ids"
export {
  getWishlistProducts,
  type WishlistProductItem,
} from "./queries/get-wishlist-products"

export { addToWishlist } from "./mutations/add-to-wishlist"
export { removeFromWishlist } from "./mutations/remove-from-wishlist"