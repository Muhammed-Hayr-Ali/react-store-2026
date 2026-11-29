/**
 * @file lib/actions/cart/index.ts
 * @description Central export file for cart actions, queries, types, and schemas.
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
  clearCart,
} from "./cart-actions"