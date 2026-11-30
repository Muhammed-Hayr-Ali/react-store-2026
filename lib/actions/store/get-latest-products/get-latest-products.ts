/**
 * @file lib/actions/store/get-latest-products/get-latest-products.ts
 * @role Implements `getLatestProducts` for the store domain.
 * @inputs rawInput: GetLatestProductssInput = {}
 * @outputs Promise<GetLatestProductssResult>
 */
"use server"

import { createClient } from "@/lib/database/supabase/server"
import {
  getLatestProductssSchema,
  type GetLatestProductssInput,
} from "./schemas"
import type { LatestProductsItem, GetLatestProductssResult } from "./types"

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
    const supabase = await createClient()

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
      console.error("[products] getLatestProducts query failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_LATEST_PRODUCTS_ERROR" }
    }

    const items: LatestProductsItem[] = (data ?? []).map((row) => ({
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
    }))

    return {
      success: true,
      data: items,
      totalCount: items.length,
    }
  } catch (err) {
    console.error("[products] getLatestProducts failed", err)
    return {
      success: false,
      error: "FETCH_LATEST_PRODUCTS_ERROR",
    }
  }
}
