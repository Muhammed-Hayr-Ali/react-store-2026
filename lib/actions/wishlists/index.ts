/**
 * @file lib/actions/wishlists/index.ts
 * @role Exposes the public wishlist action API.
 * @inputs None (types/schemas/re-exports only).
 * @outputs addToWishlist, removeFromWishlist, getWishlistProductIds, wishlistSchema, WishlistInput
 */
// Mutations
export { addToWishlist } from "./mutations/add-to-wishlist"
export { removeFromWishlist } from "./mutations/remove-from-wishlist"

// Queries
export { getWishlistProductIds } from "./queries/get-wishlist-product-ids"

// Schemas
export { wishlistSchema, type WishlistInput } from "./schemas"
