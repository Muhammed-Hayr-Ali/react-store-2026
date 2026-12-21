/**
 * @file lib/actions/store/product-details/get-product-details.ts
 * @role Retrieves full product details including active variants with Next.js unstable_cache and Zod normalization.
 * @inputs slug: string
 * @outputs Promise<ApiResult<FullProductDetails>>
 */
"use server"

import { unstable_cache } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import type { ApiResult } from "@/lib/actions/types/utils"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Database } from "@/lib/database/supabase/database.types"
import type { BrandDetail, CategoryDetail, FullProductDetails } from "./types"
import {
  brandDetailSchema,
  categoryDetailSchema,
  fullProductDetailsSchema,
  normalizeProductVariant,
  productSlugSchema,
  rawProductRowSchema,
  rawProductVariantSchema,
} from "./schemas"

function createCacheClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!url || !anonKey) {
    throw new Error("Missing Supabase public environment variables.")
  }
  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function firstOrNull<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null
  return Array.isArray(value) ? (value[0] ?? null) : value
}

const getCachedProductDetails = unstable_cache(
  async (slug: string): Promise<FullProductDetails | null> => {
    const supabase = createCacheClient()

    const { data, error } = await supabase
      .from("products")
      .select(
        `
        id,
        name,
        slug,
        description,
        is_active,
        is_featured,
        created_at,
        meta_title,
        meta_description,
        default_image_url,
        sku,
        price,
        compare_at_price,
        stock_quantity,
        low_stock_threshold,
        track_inventory,
        pricing_currency,
        category:categories!products_category_id_fkey (
          id,
          name,
          name_ar,
          slug,
          parent_id,
          is_active
        ),
        brand:brands!products_brand_id_fkey (
          id,
          name,
          name_ar,
          slug,
          image_url,
          image_alt,
          is_active
        ),
        product_variants (
          id,
          sku,
          name,
          price,
          compare_at_price,
          stock_quantity,
          track_inventory,
          is_active,
          attributes,
          low_stock_threshold,
          sort_order,
          image_url,
          pricing_currency
        )
      `
      )
      .eq("slug", slug)
      .eq("is_active", true)
      .order("sort_order", {
        referencedTable: "product_variants",
        ascending: true,
      })
      .order("id", { referencedTable: "product_variants", ascending: true })
      .maybeSingle()

    // رمي الخطأ يمنع تخزين فشل مؤقت في الكاش على أنه "منتج غير موجود"
    if (error) throw new Error(error.message)
    if (!data) return null

    const parsedProduct = rawProductRowSchema.parse(data)

    const rawCategory = firstOrNull(data.category)
    const category: CategoryDetail | null =
      rawCategory && rawCategory.is_active !== false
        ? categoryDetailSchema.parse(rawCategory)
        : null

    const rawBrand = firstOrNull(data.brand)
    const brand: BrandDetail | null =
      rawBrand && rawBrand.is_active ? brandDetailSchema.parse(rawBrand) : null

    let parentCategory: CategoryDetail | null = null
    if (category?.parent_id) {
      const { data: parentData, error: parentError } = await supabase
        .from("categories")
        .select("id, name, name_ar, slug, parent_id, is_active")
        .eq("id", category.parent_id)
        .maybeSingle()

      if (parentError) throw new Error(parentError.message)

      if (parentData && parentData.is_active !== false) {
        parentCategory = categoryDetailSchema.parse(parentData)
      }
    }

    const allVariants = Array.isArray(data.product_variants)
      ? data.product_variants
      : []

    const activeVariants = allVariants
      .filter((variant) => variant.is_active)
      .map((variant) =>
        normalizeProductVariant(rawProductVariantSchema.parse(variant))
      )

    return fullProductDetailsSchema.parse({
      ...parsedProduct,
      pricing_currency: parsedProduct.pricing_currency ?? null,
      category,
      parent_category: parentCategory,
      brand,
      product_variants: activeVariants,
      has_variants: allVariants.length > 0,
    })
  },
  ["product-details-cache-v5"],
  {
    revalidate: 3600,
    tags: [CACHE_TAG.PRODUCTS],
  }
)

export async function getProductDetails(
  slug: string
): Promise<ApiResult<FullProductDetails>> {
  const parsedSlug = productSlugSchema.safeParse(slug)
  if (!parsedSlug.success) {
    return {
      success: false,
      error: "INVALID_SLUG",
      fieldErrors: {
        database: parsedSlug.error.issues.map(
          (issue: { message: string }) => issue.message
        ),
      },
    }
  }

  try {
    const product = await getCachedProductDetails(parsedSlug.data)

    if (!product) {
      return {
        success: false,
        error: "PRODUCT_NOT_FOUND",
        fieldErrors: {
          database: [`No active product found for slug: ${parsedSlug.data}`],
        },
      }
    }

    return { success: true, data: product }
  } catch (error) {
    console.error("[getProductDetails]", parsedSlug.data, error)
    return {
      success: false,
      error: "FETCH_PRODUCT_ERROR",
    }
  }
}