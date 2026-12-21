/**
 * @file lib/actions/store/get-featured-products/types.ts
 * @role Implements FeaturedProductVariant, FeaturedProductItem (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs FeaturedProductVariant, FeaturedProductItem, GetFeaturedProductsSuccess, GetFeaturedProductsFailure, GetFeaturedProductsResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type FeaturedProductVariant = Pick<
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
  | "pricing_currency"
> & {
  pricing_currency?: PricingCurrency
}

export interface FeaturedProductItem extends Pick<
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
> {
  pricing_currency?: PricingCurrency
  // فارغة للمنتج البسيط: يُعتمد على سعر المنتج ومخزونه
  product_variants: FeaturedProductVariant[]
}

export type GetFeaturedProductsSuccess = Extract<
  ApiResult<FeaturedProductItem[]>,
  { success: true }
> & {
  totalCount: number
}

export type GetFeaturedProductsFailure = Extract<
  ApiResult<FeaturedProductItem[]>,
  { success: false }
>

export type GetFeaturedProductsResult =
  GetFeaturedProductsSuccess | GetFeaturedProductsFailure