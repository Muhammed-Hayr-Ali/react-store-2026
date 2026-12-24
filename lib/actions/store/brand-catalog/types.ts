/**
 * @file lib/actions/store/brand-catalog/types.ts
 * @role Implements BrandDetails, BrandProduct, BrandCatalogPage (store domain).
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type BrandRow = Database["public"]["Tables"]["brands"]["Row"]
type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type BrandDetails = Pick<
  BrandRow,
  "id" | "slug" | "name" | "name_ar" | "description" | "description_ar"
>

export interface BrandProduct extends Pick<ProductRow, "id" | "name" | "slug"> {
  variantId: VariantRow["id"] | null
  priceInCents: number
  compareAtPriceInCents: number | null
  pricingCurrency: PricingCurrency
  stockQuantity: number
  trackInventory: boolean
  imageUrl: ProductRow["default_image_url"] | null
  imageAlt: ProductRow["name"]
  rating: number
  reviewCount: number
}

export interface BrandCatalogPage {
  brand: BrandDetails | null
  products: BrandProduct[]
  hasNext: boolean
  page: number
  pageSize: number
}

export type GetBrandCatalogSuccess = Extract<
  ApiResult<BrandCatalogPage>,
  { success: true }
>

export type GetBrandCatalogFailure = Extract<
  ApiResult<BrandCatalogPage>,
  { success: false }
>

export type GetBrandCatalogResult =
  GetBrandCatalogSuccess | GetBrandCatalogFailure