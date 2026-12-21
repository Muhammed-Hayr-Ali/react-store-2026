/**
 * @file lib/actions/store/get-latest-products/get-latest-products.ts
 * @role Implements `getLatestProducts` for the store domain with Next.js unstable_cache support.
 * @inputs rawInput: GetLatestProductssInput = {}
 * @outputs Promise<GetLatestProductssResult>
 */
"use server"

import { unstable_cache } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { CACHE_TAG } from "@/lib/config/app_config"
import {
  getLatestProductssSchema,
  type GetLatestProductssInput,
} from "./schemas"
import type { LatestProductsItem, GetLatestProductssResult } from "./types"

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
 * عبر الطلبات (مع تضمين limit و excludeFeatured تلقائياً في مفتاح الكاش).
 */
const getCachedLatestProducts = unstable_cache(
  async (
    limit: number,
    excludeFeatured: boolean
  ): Promise<LatestProductsItem[]> => {
    const supabase = createCacheableSupabaseClient()

    let query = supabase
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
          description,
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

    // المنتجات المميّزة لا تُستثنى إلا بطلب صريح (الصفحة الرئيسية تفعل ذلك
    // لأن المميّزة تُعرض أصلاً في السلايدر).
    if (excludeFeatured) {
      query = query.eq("is_featured", false)
    }

    const { data, error } = await query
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
      description: row.description,
      product_variants: row.product_variants ?? [],
      is_imported: row.is_imported,
      import_price_usd: row.import_price_usd,
    }))
  },
  ["latest-products"],
  {
    revalidate: false, // لا يُعاد التحقق من الكاش تلقائياً، بل يُعاد فقط عند إعادة بناء التطبيق
    tags: [CACHE_TAG.PRODUCTS],
  }
)

export async function getLatestProducts(
  rawInput: GetLatestProductssInput = {}
): Promise<GetLatestProductssResult> {
  const parsed = getLatestProductssSchema.safeParse(rawInput)
  if (!parsed.success) {
    return {
      success: false,
      error: "INVALID_PARAMETERS",
    }
  }

  const { limit = 8, excludeFeatured = false } = parsed.data

  try {
    const items = await getCachedLatestProducts(limit, excludeFeatured)

    return {
      success: true,
      data: items,
      totalCount: items.length,
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error"

    console.error("[getLatestProducts] Database query failed", { message })

    return {
      success: false,
      error: "FETCH_LATEST_PRODUCTS_ERROR",
    }
  }
}
