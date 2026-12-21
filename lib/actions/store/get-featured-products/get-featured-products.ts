/**
 * @file lib/actions/store/get-featured-products/get-featured-products.ts
 * @role Implements `getFeaturedProducts` for the store domain with Next.js unstable_cache support.
 * @inputs rawInput: GetFeaturedProductsInput = {}
 * @outputs Promise<GetFeaturedProductsResult>
 */
"use server"

import { unstable_cache } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { CACHE_TAG } from "@/lib/config/app_config"
import {
  getFeaturedProductsSchema,
  type GetFeaturedProductsInput,
} from "./schemas"
import type { FeaturedProductItem, GetFeaturedProductsResult } from "./types"

/**
 * عميل عام بدون cookies ليكون آمناً داخل unstable_cache.
 */
function createCacheableSupabaseClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error("Missing Supabase public environment variables")
  }

  return createClient(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  })
}

/**
 * تُعرَّف مرة واحدة على مستوى الوحدة لإعادة استخدام نفس مدخل الكاش
 * عبر الطلبات (مع تضمين limit تلقائياً في مفتاح الكاش).
 */
const getCachedFeaturedProducts = unstable_cache(
  async (limit: number): Promise<FeaturedProductItem[]> => {
    const supabase = createCacheableSupabaseClient()

    const { data, error } = await supabase
      .from("products")
      .select(
        `
          id,
          name,
          slug,
          is_featured,
          default_image_url,
          price,
          compare_at_price,
          stock_quantity,
          track_inventory,
          import_price_usd,
          is_imported,
          product_variants (
            id,
            name,
            sku,
            attributes,
            price,
            compare_at_price,
            stock_quantity,
            track_inventory,
            image_url
          )
        `
      )
      .eq("is_active", true)
      .eq("is_featured", true)
      .order("created_at", { ascending: false })
      .limit(limit)

    if (error) {
      throw new Error(error.message)
    }

    return (data ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      slug: row.slug,
      is_featured: row.is_featured,
      default_image_url: row.default_image_url,
      price: row.price,
      compare_at_price: row.compare_at_price,
      stock_quantity: row.stock_quantity,
      track_inventory: row.track_inventory,
      product_variants: row.product_variants ?? [],
      is_imported: row.is_imported,
      import_price_usd: row.import_price_usd,
    }))
  },
  ["featured-products"],
  {
    revalidate: 3600,
    tags: [CACHE_TAG.PRODUCTS],
  }
)

export async function getFeaturedProducts(
  rawInput: GetFeaturedProductsInput = {}
): Promise<GetFeaturedProductsResult> {
  const parsed = getFeaturedProductsSchema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      success: false,
      error: "INVALID_PARAMETERS",
    }
  }

  const { limit = 8 } = parsed.data

  try {
    const items = await getCachedFeaturedProducts(limit)

    return {
      success: true,
      data: items,
      totalCount: items.length,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error"

    console.error("[getFeaturedProducts] Database query failed", { message })

    return {
      success: false,
      error: "FETCH_FEATURED_PRODUCTS_ERROR",
    }
  }
}
