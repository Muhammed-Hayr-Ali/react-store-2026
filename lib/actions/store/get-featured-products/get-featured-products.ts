/**
 * @file lib/actions/store/get-featured-products/get-featured-products.ts
 * @role Implements `getFeaturedProducts` for the store domain.
 * @inputs rawInput: GetFeaturedProductsInput = {}
 * @outputs Promise<GetFeaturedProductsResult>
 */
"use server"

import { createClient } from "@/lib/database/supabase/server"
import {
  getFeaturedProductsSchema,
  type GetFeaturedProductsInput,
} from "./schemas"
import type {
  FeaturedProductItem,
  GetFeaturedProductsResult,
} from "./types"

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
    const supabase = await createClient()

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
      console.error("[products] getFeaturedProducts query failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_FEATURED_PRODUCTS_ERROR" }
    }

    const items: FeaturedProductItem[] = (data ?? []).map((row) => ({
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
    }))

    return {
      success: true,
      data: items,
      totalCount: items.length,
    }
  } catch (err) {
    console.error("[products] getFeaturedProducts failed", err)
    return {
      success: false,
      error: "FETCH_FEATURED_PRODUCTS_ERROR",
    }
  }
}