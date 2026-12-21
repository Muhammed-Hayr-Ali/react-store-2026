/**
 * @file lib/actions/cart/index.ts
 * @role Public barrel exports for cart schemas, types, queries, and mutations.
 */

export {
  addToCartSchema,
  updateCartItemSchema,
  removeCartItemSchema,
  type AddToCartInput,
  type UpdateCartItemInput,
  type RemoveCartItemInput,
} from "./schemas"

export type {
  CartRow,
  CartInsert,
  CartUpdate,
  CartItemRow,
  CartItemInsert,
  CartItemUpdate,
  CartDisplayItem,
  CartQueryResult,
} from "./types"

export type { GuestCartItem } from "./cookie-cart"

export { getCart } from "./queries/get-cart"

export { addToCart } from "./mutations/add-to-cart"
export { updateCartItem } from "./mutations/update-cart-item"
export { removeCartItem } from "./mutations/remove-cart-item"
export { mergeGuestCartToUser } from "./mutations/merge-guest-cart"