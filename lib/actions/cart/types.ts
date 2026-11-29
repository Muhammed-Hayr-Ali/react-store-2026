/**
 * @file lib/actions/cart/types.ts
 * @description TypeScript types and interfaces for Cart system with optional variants and variant image fallback.
 */

import { Tables } from "@/lib/database/supabase/database.types"

 
export type CartRecord = Tables<"carts">
export type CartItemRecord = Tables<"cart_items">

export type CartItemQueryResult = CartItemRecord & {
  products: Pick<
    Tables<"products">,
    | "id"
    | "name"
    | "description"
    | "slug"
    | "default_image_url"
    | "price"
    | "compare_at_price"
    | "stock_quantity"
    | "track_inventory"
    | "sku"
  >
  // null للمنتج بلا متغيرات
  product_variants: Pick<
    Tables<"product_variants">,
    | "id"
    | "price"
    | "stock_quantity"
    | "track_inventory"
    | "sku"
    | "image_url"
  > | null
  resolved_image_url: string | null
}

export type CartQueryResult = CartRecord & {
  items: CartItemQueryResult[]
}
