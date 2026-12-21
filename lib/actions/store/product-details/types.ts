/**
 * @file lib/actions/store/product-details/types.ts
 * @role TypeScript types for the store product details query and UI consumption.
 * @inputs None (types/schemas/re-exports only).
 * @outputs ProductAttributeValue, ProductAttributesMap, ProductVariantDetail, CategoryDetail, BrandDetail, FullProductDetails
 */
import type { Tables } from "@/lib/database/supabase/database.types"
import type { PricingCurrency } from "../../products/types"

export type ProductAttributeValue = string | number | boolean
export type ProductAttributesMap = Record<string, ProductAttributeValue>

export type ProductVariantDetail = Omit<
  Pick<
    Tables<"product_variants">,
    | "id"
    | "sku"
    | "name"
    | "price"
    | "compare_at_price"
    | "stock_quantity"
    | "track_inventory"
    | "is_active"
    | "attributes"
    | "low_stock_threshold"
    | "sort_order"
    | "image_url"
  >,
  "attributes"
> & {
  pricing_currency?: PricingCurrency | null
  attributes: ProductAttributesMap | null
}

export type CategoryDetail = Pick<
  Tables<"categories">,
  "id" | "name" | "name_ar" | "slug" | "parent_id" | "is_active"
>

export type BrandDetail = Pick<
  Tables<"brands">,
  "id" | "name" | "name_ar" | "slug" | "image_url" | "image_alt" | "is_active"
>

export type FullProductDetails = Pick<
  Tables<"products">,
  | "id"
  | "name"
  | "slug"
  | "description"
  | "is_active"
  | "is_featured"
  | "created_at"
  | "meta_title"
  | "meta_description"
  | "default_image_url"
  | "sku"
  | "price"
  | "compare_at_price"
  | "stock_quantity"
  | "low_stock_threshold"
  | "track_inventory"
> & {
  category: CategoryDetail | null
  parent_category: CategoryDetail | null
  brand: BrandDetail | null
  pricing_currency?: PricingCurrency | null
  /** المتغيرات المفعّلة فقط */
  product_variants: ProductVariantDetail[]
  /** true إذا كان للمنتج متغيرات في الجدول حتى لو كانت غير مفعّلة */
  has_variants: boolean
}