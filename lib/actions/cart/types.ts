/**
 * @file lib/actions/cart/types.ts
 * @role Domain and database types for the cart feature.
 */
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from "@/lib/database/supabase/database.types"

export type CartRow = Tables<"carts">
export type CartInsert = TablesInsert<"carts">
export type CartUpdate = TablesUpdate<"carts">

export type CartItemRow = Tables<"cart_items">
export type CartItemInsert = TablesInsert<"cart_items">
export type CartItemUpdate = TablesUpdate<"cart_items">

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