/**
 * @file lib/actions/store/storefront-products/types.ts
 * @role Result and entity types for storefront explore product listings and search.
 * @inputs None (types/schemas/re-exports only).
 * @outputs ExploreProductVariant, ExploreProductItem, StorefrontProductsPage, StorefrontProductsResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type ExploreProductVariant = Pick<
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

export interface ExploreProductItem extends Pick<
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
  product_variants: ExploreProductVariant[]
}

export interface StorefrontProductsPage {
  items: ExploreProductItem[]
  total: number
  page: number
  pageSize: number
  totalPages: number
}

export type StorefrontProductsResult = ApiResult<StorefrontProductsPage>