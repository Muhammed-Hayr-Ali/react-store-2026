/**
 * @file lib/actions/cart/index.ts
 * @role Central export file for cart actions, queries, types, and schemas.
 * @inputs None (types/schemas/re-exports only).
 * @outputs getCart, addToCart, updateCartItem, removeCartItem
 */
// 1. Types
export * from "./types"

// 2. Schemas
export * from "./schemas"

// 3. Queries & Mutations (Guest cookie + Authenticated Supabase cart)
export {
  getCart,
  addToCart,
  updateCartItem,
  removeCartItem,
} from "./cart-actions"