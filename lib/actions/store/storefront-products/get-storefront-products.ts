/**
 * @file lib/actions/store/storefront-products/get-storefront-products.ts
 * @description Paginated storefront product query used by /products, /explore and
 * the header search box.
 *
 * Reading through `createPublicServerClient()` (anon key, no cookies) keeps the
 * query stateless so it can run on the server for any visitor.
 *
 * Search is implemented with ILIKE on `name` / `sku`. The term is sanitised
 * before it is interpolated into the PostgREST `or=` filter: PostgREST uses `,`
 * and `(` `)` as filter separators, so leaving them in would allow injecting
 * extra conditions. `%` and `_` are stripped as well so a visitor cannot turn
 * the query into a full-table wildcard scan.
 */

import "server-only"

import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"
import { createPublicServerClient } from "@/lib/database/supabase/public"

import {
  storefrontProductsSchema,
  type StorefrontProductsInput,
  type StorefrontProductsParams,
} from "./schemas"
import type { StorefrontProductsResult } from "./types"

const PRODUCT_SELECT = `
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

/**
 * ينقّي نص البحث من محارف PostgREST المحجوزة.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .replace(/[,()"'\\%_*:]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export async function getStorefrontProducts(
  rawInput: StorefrontProductsInput = {}
): Promise<StorefrontProductsResult> {
  const parsed = storefrontProductsSchema.safeParse(rawInput)
  if (!parsed.success) {
    return { success: false, error: "INVALID_PARAMETERS" }
  }

  const params: StorefrontProductsParams = parsed.data
  const { page, pageSize, sort, featuredOnly, onSaleOnly } = params
  const rawSearch = params.search?.trim() ?? ""
  const searchTerm = sanitizeSearchTerm(rawSearch)

  // نص بحث غير فارغ لكنه لا يحتوي أي محرف صالح (مثل "%%%") ⇒ لا نتائج،
  // وليس "كل المنتجات".
  if (rawSearch && !searchTerm) {
    return {
      success: true,
      data: { items: [], total: 0, page, pageSize, totalPages: 1 },
    }
  }

  const from = (page - 1) * pageSize
  const to = from + pageSize - 1

  try {
    const supabase = await createPublicServerClient()

    let query = supabase
      .from("products")
      .select(PRODUCT_SELECT, { count: "exact" })
      .eq("is_active", true)

    if (searchTerm) {
      query = query.or(
        `name.ilike.%${searchTerm}%,sku.ilike.%${searchTerm}%`
      )
    }

    if (featuredOnly) {
      query = query.eq("is_featured", true)
    }

    if (onSaleOnly) {
      query = query.not("compare_at_price", "is", null)
    }

    if (sort === "price_asc") {
      query = query.order("price", { ascending: true })
    } else if (sort === "price_desc") {
      query = query.order("price", { ascending: false })
    } else {
      query = query.order("created_at", { ascending: false })
    }

    const { data, error, count } = await query
      .order("id", { ascending: true })
      .range(from, to)

    if (error) {
      console.error("[getStorefrontProducts] Query failed", {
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

    const total = count ?? items.length

    return {
      success: true,
      data: {
        items,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      },
    }
  } catch (error) {
    console.error("[getStorefrontProducts] Unexpected error", error)
    return { success: false, error: "FETCH_LATEST_PRODUCTS_ERROR" }
  }
}
