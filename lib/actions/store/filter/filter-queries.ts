/**
 * @file lib/actions/store/filter/filter-queries.ts
 * @role استعلامات الفلترة لصفحة /filter: جلب التصنيفات والعلامات التجارية المفعّلة والمنتجات المفلترة مع كاش.
 */
"use server"

import { cache } from "react"
import { unstable_cache } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type {
  FilterCatalogPage,
  FilterFacetBrand,
  FilterFacetCategory,
  FilterProduct,
  ProductFilterInput,
} from "./types"
import {
  FILTER_MAX_PAGE,
  FILTER_PAGE_SIZE,
  filterCatalogPageSchema,
  filterFacetBrandSchema,
  filterFacetCategorySchema,
  filterProductRowSchema,
  productFilterInputSchema,
  type FilterProductRow,
} from "./schemas"

const REVALIDATE_SECONDS = 300

function normalizeCurrency(
  value: PricingCurrency | null | undefined,
  fallback: PricingCurrency = "SYP"
): PricingCurrency {
  return value === "USD" || value === "SYP" ? value : fallback
}

function resolveCompareAtPrice(
  price: number,
  rawCompareAt: number | string | null | undefined
): number | null {
  if (!Number.isFinite(price) || price <= 0 || rawCompareAt == null) {
    return null
  }

  const compare = Number(rawCompareAt)
  if (!Number.isFinite(compare) || compare <= price) {
    return null
  }

  return compare
}

function isProductInStock(row: FilterProductRow): boolean {
  const activeVariants = row.variants.filter((v) => v.is_active)

  if (activeVariants.length > 0) {
    return activeVariants.some(
      (v) => !v.track_inventory || v.stock_quantity > 0
    )
  }

  return !row.track_inventory || row.stock_quantity > 0
}

function mapToFilterProduct(row: FilterProductRow): FilterProduct | null {
  const activeVariants = row.variants
    .filter((v) => v.is_active)
    .sort(
      (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)
    )

  const primaryVariant = activeVariants[0]
  if (!primaryVariant && row.variants.length > 0) return null

  const priced = primaryVariant ?? row
  const reviewCount = row.reviews.length
  const price = Number(priced.price)

  const productCurrency = normalizeCurrency(row.pricing_currency, "SYP")
  const pricingCurrency = normalizeCurrency(
    primaryVariant?.pricing_currency,
    productCurrency
  )

  const candidateCompareAt =
    priced.compare_at_price ??
    (primaryVariant && pricingCurrency === productCurrency
      ? row.compare_at_price
      : null)

  const compareAtPriceInCents = resolveCompareAtPrice(price, candidateCompareAt)

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    categoryId: row.category_id,
    brandId: row.brand_id,
    variantId: primaryVariant?.id ?? null,
    priceInCents: Number.isFinite(price) ? price : 0,
    compareAtPriceInCents,
    pricingCurrency,
    imageUrl: primaryVariant?.image_url || row.default_image_url || null,
    imageAlt: row.name,
    isFeatured: row.is_featured,
    inStock: isProductInStock(row),
    rating: reviewCount
      ? row.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
      : 0,
    reviewCount,
  }
}

function escapeIlikeTerm(value: string): string {
  return value.replace(/[%_\\]/g, "\\$&")
}

const fetchFilterFacetsCached = unstable_cache(
  async (): Promise<{
    categories: FilterFacetCategory[]
    brands: FilterFacetBrand[]
  }> => {
    const supabase = await createPublicServerClient()

    const [categoriesRes, brandsRes] = await Promise.all([
      supabase
        .from("categories")
        .select("id, slug, name, name_ar, parent_id, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("brands")
        .select("id, slug, name, name_ar, sort_order")
        .eq("is_active", true)
        .order("sort_order", { ascending: true })
        .order("name", { ascending: true }),
    ])

    if (categoriesRes.error) throw new Error(categoriesRes.error.message)
    if (brandsRes.error) throw new Error(brandsRes.error.message)

    const categories = (categoriesRes.data ?? []).map((row) =>
      filterFacetCategorySchema.parse(row)
    )
    const brands = (brandsRes.data ?? []).map((row) =>
      filterFacetBrandSchema.parse(row)
    )

    return { categories, brands }
  },
  ["filter-facets-v1"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [CACHE_TAG.PRODUCTS, CACHE_TAG.CATEGORIES],
  }
)

const fetchFilterFacetsOnce = cache(() => fetchFilterFacetsCached())

const fetchFilteredProductsCached = unstable_cache(
  async (
    normalizedKey: string,
    filters: Required<
      Pick<
        ProductFilterInput,
        | "q"
        | "categorySlug"
        | "brandSlug"
        | "inStock"
        | "featured"
        | "onSale"
        | "sort"
        | "page"
        | "pageSize"
      >
    >
  ): Promise<FilterCatalogPage> => {
    void normalizedKey
    const supabase = await createPublicServerClient()
    const { categories, brands } = await fetchFilterFacetsOnce()

    const selectedCategory = filters.categorySlug
      ? categories.find((c) => c.slug === filters.categorySlug) ?? null
      : null
    const selectedBrand = filters.brandSlug
      ? brands.find((b) => b.slug === filters.brandSlug) ?? null
      : null

    const from = (filters.page - 1) * filters.pageSize

    let query = supabase
      .from("products")
      .select(
        `
        id, name, slug, category_id, brand_id, price, compare_at_price,
        default_image_url, pricing_currency, stock_quantity, track_inventory,
        is_featured, created_at,
        variants:product_variants!product_variants_product_id_fkey (
          id, price, compare_at_price, sort_order, is_active, image_url,
          pricing_currency, stock_quantity, track_inventory
        ),
        reviews:product_reviews!product_reviews_product_id_fkey ( rating )
      `
      )
      .eq("is_active", true)
      .eq("reviews.is_approved", true)

    if (filters.categorySlug) {
      if (!selectedCategory) {
        return filterCatalogPageSchema.parse({
          products: [],
          facets: { categories, brands },
          applied: filters,
          hasNext: false,
          page: filters.page,
          pageSize: filters.pageSize,
        })
      }
      query = query.eq("category_id", selectedCategory.id)
    }

    if (filters.brandSlug) {
      if (!selectedBrand) {
        return filterCatalogPageSchema.parse({
          products: [],
          facets: { categories, brands },
          applied: filters,
          hasNext: false,
          page: filters.page,
          pageSize: filters.pageSize,
        })
      }
      query = query.eq("brand_id", selectedBrand.id)
    }

    if (filters.featured) {
      query = query.eq("is_featured", true)
    }

    if (filters.onSale) {
      query = query.not("compare_at_price", "is", null)
    }

    if (filters.q) {
      const term = escapeIlikeTerm(filters.q)
      query = query.or(
        `name.ilike.%${term}%,sku.ilike.%${term}%,barcode.ilike.%${term}%`
      )
    }

    switch (filters.sort) {
      case "price_asc":
        query = query.order("price", { ascending: true }).order("id")
        break
      case "price_desc":
        query = query.order("price", { ascending: false }).order("id")
        break
      case "featured":
        query = query
          .order("is_featured", { ascending: false })
          .order("created_at", { ascending: false })
          .order("id")
        break
      case "newest":
      default:
        query = query.order("created_at", { ascending: false }).order("id")
        break
    }

    const { data, error } = await query.range(from, from + filters.pageSize)
    if (error) throw new Error(error.message)

    const parsedRows = (data ?? []).map((row) =>
      filterProductRowSchema.parse(row)
    )

    const hasNext = parsedRows.length > filters.pageSize
    const pageRows = parsedRows.slice(0, filters.pageSize)

    const products = pageRows
      .map(mapToFilterProduct)
      .filter((item): item is FilterProduct => item !== null)
      .filter((item) => (!filters.inStock ? true : item.inStock))

    return filterCatalogPageSchema.parse({
      products,
      facets: { categories, brands },
      applied: filters,
      hasNext,
      page: filters.page,
      pageSize: filters.pageSize,
    })
  },
  ["filter-catalog-v2"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [CACHE_TAG.PRODUCTS, CACHE_TAG.CATEGORIES],
  }
)

const fetchFilteredProductsOnce = cache(
  (
    key: string,
    filters: Required<
      Pick<
        ProductFilterInput,
        | "q"
        | "categorySlug"
        | "brandSlug"
        | "inStock"
        | "featured"
        | "onSale"
        | "sort"
        | "page"
        | "pageSize"
      >
    >
  ) => fetchFilteredProductsCached(key, filters)
)

export async function getFilteredProducts(
  input: ProductFilterInput = {}
): Promise<ApiResult<FilterCatalogPage>> {
  const parsed = productFilterInputSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: "INVALID_FILTER_INPUT",
      fieldErrors: parsed.error.flatten().fieldErrors,
    }
  }

  const raw = parsed.data
  const safePage =
    raw.page && Number.isInteger(raw.page) && raw.page > 0 && raw.page <= FILTER_MAX_PAGE
      ? raw.page
      : 1
  const safePageSize =
    raw.pageSize &&
    Number.isInteger(raw.pageSize) &&
    raw.pageSize > 0 &&
    raw.pageSize <= 60
      ? raw.pageSize
      : FILTER_PAGE_SIZE

  const normalized = {
    q: raw.q?.trim() ?? "",
    categorySlug: raw.categorySlug?.trim() ?? "",
    brandSlug: raw.brandSlug?.trim() ?? "",
    inStock: Boolean(raw.inStock),
    featured: Boolean(raw.featured),
    onSale: Boolean(raw.onSale),
    sort: raw.sort ?? "newest",
    page: safePage,
    pageSize: safePageSize,
  }

  const cacheKey = JSON.stringify(normalized)

  try {
    const data = await fetchFilteredProductsOnce(cacheKey, normalized)
    return { success: true, data }
  } catch (error: unknown) {
    console.error("getFilteredProducts:", error)
    return {
      success: false,
      error: "GET_FILTERED_PRODUCTS_ERROR",
      fieldErrors: { database: ["Could not load filtered products"] },
    }
  }
}

export async function getFilterFacets(): Promise<
  ApiResult<{ categories: FilterFacetCategory[]; brands: FilterFacetBrand[] }>
> {
  try {
    const data = await fetchFilterFacetsOnce()
    return { success: true, data }
  } catch (error: unknown) {
    console.error("getFilterFacets:", error)
    return {
      success: false,
      error: "GET_FILTER_FACETS_ERROR",
      fieldErrors: { database: ["Could not load filter facets"] },
    }
  }
}