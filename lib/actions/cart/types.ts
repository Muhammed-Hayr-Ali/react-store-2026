/**
 * @file lib/actions/cart/types.ts
 * @role View/result types for the cart domain: the flattened cart item, the cart
 *       summary returned to the UI, and the inputs of the quantity mutations.
 *       Input shapes validated by Zod live in `schemas.ts`.
 * @inputs None (types only).
 * @outputs CartDisplayItem, CartQueryResult, UpdateCartItemInput, RemoveCartItemInput
 */
export interface CartDisplayItem {
  id: string
  product_id: string
  variant_id: string | null
  quantity: number
  product_name: string
  product_slug: string
  variant_name: string | null
  sku: string | null
  price: number
  compare_at_price: number | null
  stock_quantity: number
  track_inventory: boolean
  image_url: string
  line_total: number
}

export interface CartQueryResult {
  id: string | null
  is_guest: boolean
  items: CartDisplayItem[]
  total_quantity: number
  subtotal: number
}

export interface UpdateCartItemInput {
  item_id: string
  quantity: number
}

export interface RemoveCartItemInput {
  item_id: string
}
