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
import type { PricingCurrency } from "@/lib/actions/products/types"
import {
  getFeaturedProductsSchema,
  type GetFeaturedProductsInput,
} from "./schemas"
import type { FeaturedProductItem, GetFeaturedProductsResult } from "./types"

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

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
          pricing_currency,
          price,
          compare_at_price,
          stock_quantity,
          track_inventory,
          product_variants (
            id,
            name,
            sku,
            attributes,
            pricing_currency,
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

    return (data ?? []).map((row) => {
      const productRow = row as typeof row & { pricing_currency?: unknown }
      const rawVariants = Array.isArray(row.product_variants)
        ? row.product_variants
        : []

      return {
        id: row.id,
        name: row.name,
        slug: row.slug,
        is_featured: row.is_featured,
        default_image_url: row.default_image_url,
        pricing_currency: normalizePricingCurrency(productRow.pricing_currency),
        price: row.price,
        compare_at_price: row.compare_at_price,
        stock_quantity: row.stock_quantity,
        track_inventory: row.track_inventory,
        product_variants: rawVariants.map((variant) => {
          const variantRow = variant as typeof variant & {
            pricing_currency?: unknown
          }
          return {
            ...variant,
            pricing_currency: normalizePricingCurrency(
              variantRow.pricing_currency
            ),
          }
        }),
      }
    })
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