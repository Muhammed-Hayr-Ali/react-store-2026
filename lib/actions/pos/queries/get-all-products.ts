"use server"

import { unstable_cache } from "next/cache"
import { createClient } from "@supabase/supabase-js"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Database } from "@/lib/database/supabase/database.types"
import type {
  GetAllProductsResult,
  PosProductsPayload,
  PricingCurrency,
  ProductItem,
  ProductVariant,
  SmallProductItem,
} from "../types"

function createCacheableClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error("Missing Supabase public environment variables")
  }

  return createClient<Database>(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

const readPosProducts = unstable_cache(
  async (): Promise<PosProductsPayload> => {
    const supabase = createCacheableClient()

    const { data, error } = await supabase
      .from("products")
      .select(
        "id, name, barcode, category_id, default_image_url, price, compare_at_price, stock_quantity, track_inventory, low_stock_threshold, pricing_currency, is_active, product_variants(id, name, barcode, attributes, price, compare_at_price, stock_quantity, track_inventory, low_stock_threshold, image_url, pricing_currency)"
      )
      .order("is_active", { ascending: true })
      .order("created_at", { ascending: false })

    if (error) throw error

    const inactiveSellableItems: ProductItem[] = []
    const activeSellableItems: ProductItem[] = []
    const inactiveItems: SmallProductItem[] = []

    for (const row of data ?? []) {
      const currency =
        (row.pricing_currency as PricingCurrency | undefined) ?? "SYP"

      const variants = Array.isArray(row.product_variants)
        ? (row.product_variants as unknown as ProductVariant[])
        : []

      const sellableItem: ProductItem = {
        id: row.id,
        name: row.name,
        barcode: row.barcode,
        category_id: row.category_id,
        default_image_url: row.default_image_url,
        price: row.price,
        compare_at_price: row.compare_at_price,
        stock_quantity: row.stock_quantity,
        track_inventory: row.track_inventory,
        low_stock_threshold: row.low_stock_threshold,
        pricing_currency: currency,
        product_variants: variants,
      }

      if (!row.is_active) {
        inactiveItems.push({
          id: row.id,
          name: row.name,
          barcode: row.barcode,
          default_image_url: row.default_image_url,
          price: row.price,
          pricing_currency: currency,
        })
        inactiveSellableItems.push(sellableItem)
        continue
      }

      activeSellableItems.push(sellableItem)
    }

    const items = [...inactiveSellableItems, ...activeSellableItems]

    return { items, inactiveItems }
  },
  ["pos-products-all"],
  { revalidate: 3600, tags: [CACHE_TAG.PRODUCTS] }
)

export async function getAllProducts(): Promise<GetAllProductsResult> {
  try {
    const payload = await readPosProducts()
    return {
      success: true,
      data: payload,
      count: payload.items.length,
    }
  } catch {
    return { success: false, error: "FETCH_FEATURED_PRODUCTS_ERROR" }
  }
}