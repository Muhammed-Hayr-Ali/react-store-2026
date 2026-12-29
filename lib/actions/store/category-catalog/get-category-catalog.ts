/**
- @file lib/actions/store/category-catalog/get-category-catalog.ts
- @role تجلب بيانات التصنيف المفعّل ومنتجاته (مع شجرة التصنيفات الفرعية) حسب slug مع ترقيم وكاش.
- @inputs slug: string, page?: number
- @outputs Promise<ApiResult<CategoryCatalogPage>>
 */
"use server"

import { cache } from "react"
import { unstable_cache } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { CategoryCatalogPage, CategoryProduct } from "./types"
import {
  CATEGORY_MAX_PAGE,
  CATEGORY_PAGE_SIZE,
  categoryCatalogPageSchema,
  categoryNodeRowSchema,
  categorySlugInputSchema,
  productCatalogRowSchema,
  type CategoryNodeRow,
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

/** تجمع معرف التصنيف ومعرفات كل التصنيفات المتفرعة منه بكل المستويات. */
function collectCategoryTreeIds(
  rootId: string,
  categories: Pick<CategoryNodeRow, "id" | "parent_id">[]
): string[] {
  const childrenByParent = new Map<string, string[]>()

  for (const { id, parent_id } of categories) {
    if (!parent_id) continue
    const children = childrenByParent.get(parent_id)
    if (children) children.push(id)
    else childrenByParent.set(parent_id, [id])
  }

  // Set يمنع التكرار اللانهائي في حال وجود علاقة دائرية
  const ids = new Set([rootId])
  for (const id of ids) {
    for (const childId of childrenByParent.get(id) ?? []) ids.add(childId)
  }

  return [...ids]
}

function mapToCategoryProduct(row: ProductCatalogRow): CategoryProduct | null {
  const activeVariant = row.variants
    .filter((v) => v.is_active)
    .sort(
      (a, b) => a.sort_order - b.sort_order || a.id.localeCompare(b.id)
    )[0]

  // منتج له متغيرات كلها غير نشطة لا يُعرض
  if (!activeVariant && row.variants.length > 0) return null

  const priced = activeVariant ?? row
  const reviewCount = row.reviews.length
  const price = Number(priced.price)
  const productCurrency = normalizeCurrency(row.pricing_currency, "SYP")
  const pricingCurrency = normalizeCurrency(
    activeVariant?.pricing_currency,
    productCurrency
  )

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

const fetchCategoryCatalogCached = unstable_cache(
  async (slug: string, page: number): Promise<CategoryCatalogPage> => {
    const supabase = await createPublicServerClient()

    const { data: categoriesData, error: categoriesError } = await supabase
      .from("categories")
      .select("id, slug, parent_id, name, name_ar, description, description_ar")
      .eq("is_active", true)

    if (categoriesError) throw new Error(categoriesError.message)

    const categories = (categoriesData ?? []).map((row) =>
      categoryNodeRowSchema.parse(row)
    )
    const rootCategory = categories.find((c) => c.slug === slug)

    if (!rootCategory) {
      return categoryCatalogPageSchema.parse({
        category: null,
        products: [],
        hasNext: false,
        page,
        pageSize: CATEGORY_PAGE_SIZE,
      })
    }

    const categoryIds = collectCategoryTreeIds(rootCategory.id, categories)
    const from = (page - 1) * CATEGORY_PAGE_SIZE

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
      .in("category_id", categoryIds)
      .eq("is_active", true)
      .eq("reviews.is_approved", true)
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + CATEGORY_PAGE_SIZE)

    if (error) throw new Error(error.message)

    const rows = (data ?? []).map((row) => productCatalogRowSchema.parse(row))

    const products = rows
      .slice(0, CATEGORY_PAGE_SIZE)
      .map(mapToCategoryProduct)
      .filter((item): item is CategoryProduct => item !== null)

    const categoryDetails = {
      id: rootCategory.id,
      slug: rootCategory.slug,
      name: rootCategory.name,
      name_ar: rootCategory.name_ar,
      description: rootCategory.description,
      description_ar: rootCategory.description_ar,
    }

    return categoryCatalogPageSchema.parse({
      category: categoryDetails,
      products,
      hasNext: rows.length > CATEGORY_PAGE_SIZE,
      page,
      pageSize: CATEGORY_PAGE_SIZE,
    })
  },
  ["category-catalog-v3"],
  {
    revalidate: REVALIDATE_SECONDS,
    tags: [CACHE_TAG.PRODUCTS, CACHE_TAG.CATEGORIES],
  }
)

// منع تكرار الطلب بين generateMetadata والمكوّن في نفس الزيارة
const fetchCategoryCatalogOnce = cache((slug: string, page: number) =>
  fetchCategoryCatalogCached(slug, page)
)

export async function getCategoryCatalog(
  slug: string,
  page: number = 1
): Promise<ApiResult<CategoryCatalogPage>> {
  const parsedSlug = categorySlugInputSchema.safeParse(slug)
  if (!parsedSlug.success) {
    return {
      success: false,
      error: "INVALID_CATEGORY_SLUG",
      fieldErrors: {
        slug: parsedSlug.error.issues.map((issue) => issue.message),
      },
    }
  }

  const safePage =
    Number.isInteger(page) && page > 0 && page <= CATEGORY_MAX_PAGE ? page : 1

  try {
    const data = await fetchCategoryCatalogOnce(parsedSlug.data, safePage)
    return { success: true, data }
  } catch (error: unknown) {
    console.error("getCategoryCatalog:", error)
    return {
      success: false,
      error: "GET_CATEGORY_CATALOG_ERROR",
      fieldErrors: { database: ["Could not load category catalog"] },
    }
  }
}