/**
 * @file lib/actions/store/storefront-products/get-storefront-products.ts
 * @role Paginated storefront product query used by /products, /explore and the header search box. Reading through `createPublicServerClient()` (anon key, no cookies)...
 * @inputs raw: string
 * @outputs string
 */
import "server-only"

import { createPublicServerClient } from "@/lib/database/supabase/public"
import type { PricingCurrency } from "@/lib/actions/products/types"

import {
  storefrontProductsSchema,
  type StorefrontProductsInput,
  type StorefrontProductsParams,
} from "./schemas"
import type { ExploreProductItem, StorefrontProductsResult } from "./types"

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

const PRODUCT_SELECT = `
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
  description,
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
      query = query.or(`name.ilike.%${searchTerm}%,sku.ilike.%${searchTerm}%`)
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

    const items: ExploreProductItem[] = (data ?? []).map((row) => {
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
        description: row.description,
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