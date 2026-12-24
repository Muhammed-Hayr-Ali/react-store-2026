/**
 * @file lib/actions/store/category-catalog/types.ts
 * @role Implements CategoryDetails, CategoryProduct, CategoryCatalogPage (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs CategoryDetails, CategoryProduct, CategoryCatalogPage, GetCategoryCatalogSuccess, GetCategoryCatalogFailure, GetCategoryCatalogResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type CategoryRow = Database["public"]["Tables"]["categories"]["Row"]
type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type CategoryDetails = Pick<
  CategoryRow,
  "id" | "slug" | "name" | "name_ar" | "description" | "description_ar"
>

export interface CategoryProduct extends Pick<
  ProductRow,
  "id" | "name" | "slug"
> {
  variantId: VariantRow["id"] | null
  priceInCents: number
  compareAtPriceInCents: number | null
  pricingCurrency?: PricingCurrency
  stockQuantity: number
  trackInventory: boolean
  imageUrl: ProductRow["default_image_url"] | null
  imageAlt: ProductRow["name"]
  rating: number
  reviewCount: number
}

export interface CategoryCatalogPage {
  category: CategoryDetails | null
  products: CategoryProduct[]
  hasNext: boolean
  page: number
  pageSize: number
}

export type GetCategoryCatalogSuccess = Extract<
  ApiResult<CategoryCatalogPage>,
  { success: true }
>

export type GetCategoryCatalogFailure = Extract<
  ApiResult<CategoryCatalogPage>,
  { success: false }
>

export type GetCategoryCatalogResult =
  | GetCategoryCatalogSuccess
  | GetCategoryCatalogFailure