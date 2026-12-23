/**
 * @file lib/actions/store/filter/types.ts
 * @role أنواع بيانات الفلترة والمنتجات والتصنيفات والعلامات التجارية لصفحة /filter.
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"

type BrandRow = Database["public"]["Tables"]["brands"]["Row"]
type CategoryRow = Database["public"]["Tables"]["categories"]["Row"]
type ProductRow = Database["public"]["Tables"]["products"]["Row"]
type VariantRow = Database["public"]["Tables"]["product_variants"]["Row"]

export type FilterSortOption = "newest" | "price_asc" | "price_desc" | "featured"

export interface ProductFilterInput {
  q?: string
  categorySlug?: string
  brandSlug?: string
  inStock?: boolean
  featured?: boolean
  onSale?: boolean
  sort?: FilterSortOption
  page?: number
  pageSize?: number
}

export type FilterFacetCategory = Pick<
  CategoryRow,
  "id" | "slug" | "name" | "name_ar" | "parent_id" | "sort_order"
>

export type FilterFacetBrand = Pick<
  BrandRow,
  "id" | "slug" | "name" | "name_ar" | "sort_order"
>

export interface FilterFacets {
  categories: FilterFacetCategory[]
  brands: FilterFacetBrand[]
}

export interface FilterProduct extends Pick<
  ProductRow,
  "id" | "name" | "slug"
> {
  categoryId: ProductRow["category_id"]
  brandId: ProductRow["brand_id"]
  variantId: VariantRow["id"] | null
  priceInCents: number
  compareAtPriceInCents: number | null
  pricingCurrency: PricingCurrency
  imageUrl: ProductRow["default_image_url"] | null
  imageAlt: ProductRow["name"]
  isFeatured: ProductRow["is_featured"]
  inStock: boolean
  rating: number
  reviewCount: number
}

export interface AppliedFilters {
  q: string
  categorySlug: string
  brandSlug: string
  inStock: boolean
  featured: boolean
  onSale: boolean
  sort: FilterSortOption
  page: number
  pageSize: number
}

export interface FilterCatalogPage {
  products: FilterProduct[]
  facets: FilterFacets
  applied: AppliedFilters
  hasNext: boolean
  page: number
  pageSize: number
}

export type GetFilteredProductsSuccess = Extract<
  ApiResult<FilterCatalogPage>,
  { success: true }
>

export type GetFilteredProductsFailure = Extract<
  ApiResult<FilterCatalogPage>,
  { success: false }
>

export type GetFilteredProductsResult =
  | GetFilteredProductsSuccess
  | GetFilteredProductsFailure