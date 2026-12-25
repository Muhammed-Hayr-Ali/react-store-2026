/**
 * @file lib/actions/store/brand-catalog/get-brand-catalog.ts
 * @role تجلب بيانات العلامة التجارية المفعّلة ومنتجاتها حسب slug مع ترقيم وكاش.
 */
"use server"

import { cache } from "react"
import { unstable_cache } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { BrandCatalogPage, BrandProduct } from "./types"
import {
  BRAND_MAX_PAGE,
  BRAND_PAGE_SIZE,
  brandCatalogPageSchema,
  brandDetailsRowSchema,
  brandSlugInputSchema,
  productCatalogRowSchema,
  type ProductCatalogRow,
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

function mapToBrandProduct(row: ProductCatalogRow): BrandProduct | null {
  const activeVariant = row.variants
    .filter((v) => v.is_active)
    .sort(
      (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)
    )[0]

  if (!activeVariant && row.variants.length > 0) return null

  const priced = activeVariant ?? row
  const reviewCount = row.reviews.length
  const price = Number(priced.price)

  const productCurrency = normalizeCurrency(row.pricing_currency, "SYP")
  const pricingCurrency = normalizeCurrency(
    activeVariant?.pricing_currency,
    productCurrency
  )

  // نأخذ compare_at_price من السجل المسعّر أولاً، وإذا كان variant بلا سعر قبل خصم
  // وبنفس عملة المنتج نتحقق من fallback للمنتج الأساسي فقط.
  const candidateCompareAt =
    priced.compare_at_price ??
    (activeVariant && pricingCurrency === productCurrency
      ? row.compare_at_price
      : null)

  const compareAtPriceInCents = resolveCompareAtPrice(price, candidateCompareAt)

  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    variantId: activeVariant?.id ?? null,
    priceInCents: Number.isFinite(price) ? price : 0,
    compareAtPriceInCents,
    pricingCurrency,
    stockQuantity: priced.stock_quantity,
    trackInventory: priced.track_inventory,
    imageUrl: activeVariant?.image_url || row.default_image_url || null,
    imageAlt: row.name,
    rating: reviewCount
      ? row.reviews.reduce((sum, r) => sum + r.rating, 0) / reviewCount
      : 0,
    reviewCount,
  }
}

const fetchBrandCatalogCached = unstable_cache(
  async (slug: string, page: number): Promise<BrandCatalogPage> => {
    const supabase = await createPublicServerClient()

    const { data: brandData, error: brandError } = await supabase
      .from("brands")
      .select("id, slug, name, name_ar, description, description_ar")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle()

    if (brandError) throw new Error(brandError.message)

    if (!brandData) {
      return brandCatalogPageSchema.parse({
        brand: null,
        products: [],
        hasNext: false,
        page,
        pageSize: BRAND_PAGE_SIZE,
      })
    }

    const brand = brandDetailsRowSchema.parse(brandData)
    const from = (page - 1) * BRAND_PAGE_SIZE

    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id, name, slug, price, compare_at_price, default_image_url, pricing_currency,
        stock_quantity, track_inventory,
        variants:product_variants!product_variants_product_id_fkey (
          id, price, compare_at_price, sort_order, is_active, image_url, pricing_currency,
          stock_quantity, track_inventory
        ),
        reviews:product_reviews!product_reviews_product_id_fkey ( rating )
      `
      )
      .eq("brand_id", brand.id)
      .eq("is_active", true)
      .eq("reviews.is_approved", true)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BRAND_PAGE_SIZE)

    if (error) throw new Error(error.message)

    const rows = (data ?? []).map((row) => productCatalogRowSchema.parse(row))

    const products = rows
      .slice(0, BRAND_PAGE_SIZE)
      .map(mapToBrandProduct)
      .filter((item): item is BrandProduct => item !== null)

    return brandCatalogPageSchema.parse({
      brand,
      products,
      hasNext: rows.length > BRAND_PAGE_SIZE,
      page,
      pageSize: BRAND_PAGE_SIZE,
    })
  },
  ["brand-catalog-v4"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [CACHE_TAG.PRODUCTS, CACHE_TAG.CATEGORIES],
  }
)

const fetchBrandCatalogOnce = cache((slug: string, page: number) =>
  fetchBrandCatalogCached(slug, page)
)

export async function getBrandCatalog(
  slug: string,
  page: number = 1
): Promise<ApiResult<BrandCatalogPage>> {
  const parsedSlug = brandSlugInputSchema.safeParse(slug)
  if (!parsedSlug.success) {
    return {
      success: false,
      error: "INVALID_BRAND_SLUG",
      fieldErrors: {
        slug: parsedSlug.error.issues.map((issue) => issue.message),
      },
    }
  }

  const safePage =
    Number.isInteger(page) && page > 0 && page <= BRAND_MAX_PAGE ? page : 1

  try {
    const data = await fetchBrandCatalogOnce(parsedSlug.data, safePage)
    return { success: true, data }
  } catch (error: unknown) {
    console.error("getBrandCatalog:", error)
    return {
      success: false,
      error: "GET_BRAND_CATALOG_ERROR",
      fieldErrors: { database: ["Could not load brand catalog"] },
    }
  }
}