/**
 * @file lib/actions/store/get-latest-products/types.ts
 * @role Implements LatestProductsVariant, LatestProductsItem (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs LatestProductsVariant, LatestProductsItem, GetLatestProductssSuccess, GetLatestProductssFailure, GetLatestProductssResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type LatestProductsVariant = Pick<
  VariantRow,
  | "id"
  | "name"
  | "sku"
  | "attributes"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "track_inventory"
  | "image_url"
> & {
  pricing_currency?: PricingCurrency
}

export interface LatestProductsItem extends Pick<
  ProductRow,
  | "id"
  | "name"
  | "slug"
  | "is_featured"
  | "default_image_url"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "track_inventory"
  | "description"
> {
  pricing_currency?: PricingCurrency
  // فارغة للمنتج البسيط: يُعتمد على سعر المنتج ومخزونه
  product_variants: LatestProductsVariant[]
}

export type GetLatestProductssSuccess = Extract<
  ApiResult<LatestProductsItem[]>,
  { success: true }
> & {
  totalCount: number
}

export type GetLatestProductssFailure = Extract<
  ApiResult<LatestProductsItem[]>,
  { success: false }
>

export type GetLatestProductssResult =
  GetLatestProductssSuccess | GetLatestProductssFailure