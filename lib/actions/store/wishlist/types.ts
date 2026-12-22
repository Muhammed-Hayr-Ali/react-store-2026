/**
 * @file lib/actions/wishlists/types.ts
 * @role Domain and database types for the wishlists feature.
 */
import type { Tables, TablesInsert, TablesUpdate } from "@/lib/database/supabase/database.types"
import { PricingCurrency } from "../../products/types"

export type WishlistRow = Tables<"wishlists">
export type WishlistInsert = TablesInsert<"wishlists">
export type WishlistUpdate = TablesUpdate<"wishlists">

export type WishlistProductSummary = Pick<
  Tables<"products">,
  | "id"
  | "name"
  | "slug"
  | "price"
  | "compare_at_price"
  | "default_image_url"
  | "stock_quantity"
  | "track_inventory"
  | "is_active"
  | "pricing_currency"
> & {
  pricing_currency?: PricingCurrency
}





export type WishlistItemWithProduct = {
  id: string
  user_id: string
  product_id: string
  created_at: string
  product: WishlistProductSummary | null
}

export type WishlistProductItem = WishlistItemWithProduct