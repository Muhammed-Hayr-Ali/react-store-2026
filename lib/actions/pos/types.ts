/**
 * @file lib/actions/store/get-featured-products/types.ts
 * @role Implements ProductVariant, ProductItem, SmallProductItem (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs ProductVariant, ProductItem, SmallProductItem, GetAllProductsSuccess, GetAllProductsFailure, GetAllProductsResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"

export type PricingCurrency = "SYP" | "USD"

type CategoryRow = Database["public"]["Tables"]["categories"]["Row"]
type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type ProductVariant = Omit<
  Pick<
    VariantRow,
    | "id"
    | "name"
    | "barcode"
    | "attributes"
    | "price"
    | "compare_at_price"
    | "stock_quantity"
    | "track_inventory"
    | "low_stock_threshold"
    | "image_url"
    | "pricing_currency"
  >,
  "pricing_currency"
> & {
  pricing_currency?: PricingCurrency
}

export interface ProductItem extends Pick<
  ProductRow,
  | "id"
  | "name"
  | "barcode"
  | "category_id"
  | "default_image_url"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "track_inventory"
  | "low_stock_threshold"
> {
  pricing_currency?: PricingCurrency
  product_variants: ProductVariant[]
}

export interface SmallProductItem extends Pick<
  ProductRow,
  "id" | "name" | "barcode" | "default_image_url" | "price"
> {
  pricing_currency?: PricingCurrency
}

export interface PosProductsPayload {
  items: ProductItem[]
  inactiveItems: SmallProductItem[]
}

export type GetAllProductsSuccess = Extract<
  ApiResult<PosProductsPayload>,
  { success: true }
> & {
  count: number
}

export type GetAllProductsFailure = Extract<
  ApiResult<PosProductsPayload>,
  { success: false }
>

export type GetAllProductsResult = GetAllProductsSuccess | GetAllProductsFailure

// category
export type CategoryNode = Pick<
  CategoryRow,
  "id" | "name" | "name_ar" | "slug" | "parent_id"
>

export interface CategoryWithDescendants extends CategoryNode {
  /** التصنيف نفسه + جميع الأبناء والأحفاد */
  categoryIds: string[]
  /** الأبناء والأحفاد فقط بدون التصنيف نفسه */
  descendantIds: string[]
}

export interface CategoriesPayload {
  items: CategoryWithDescendants[]
  rootItems: CategoryWithDescendants[]
}

export type GetCategoriesSuccess = Extract<
  ApiResult<CategoriesPayload>,
  { success: true }
> & {
  count: number
  rootCount: number
}

export type GetCategoriesFailure = Extract<
  ApiResult<CategoriesPayload>,
  { success: false }
>

export type GetCategoriesResult = GetCategoriesSuccess | GetCategoriesFailure
