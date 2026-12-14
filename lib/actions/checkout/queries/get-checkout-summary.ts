"use server"

/**
 * @file lib/actions/checkout/queries/get-checkout-summary.ts
 * @role Fetches user addresses, verified cart items in USD cents, and hybrid shipping totals.
 */

import { calculateShipping } from "@/lib/config/shipping"
import type {
  CheckoutActionResult,
  CheckoutAddressRow,
  CheckoutSummaryData,
  CheckoutVerifiedItem,
} from "../types"
import { createClient } from "@/lib/database/supabase/server"

interface CheckoutCartItemQueryRow {
  id: string
  product_id: string
  variant_id: string | null
  quantity: number
  product: {
    id: string
    name: string
    sku: string | null
    default_image_url: string
    price: number
    stock_quantity: number
    track_inventory: boolean
    is_active: boolean
  } | null
  variant: {
    id: string
    name: string | null
    sku: string | null
    image_url: string | null
    price: number
    stock_quantity: number
    track_inventory: boolean
    is_active: boolean
  } | null
}

export async function getCheckoutSummary(): Promise<
  CheckoutActionResult<CheckoutSummaryData>
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const [addressesRes, cartRes] = await Promise.all([
      supabase
        .from("addresses")
        .select("*")
        .eq("user_id", user.id)
        .order("is_default", { ascending: false })
        .order("created_at", { ascending: false })
        .returns<CheckoutAddressRow[]>(),
      supabase
        .from("carts")
        .select("id")
        .eq("user_id", user.id)
        .maybeSingle<{ id: string }>(),
    ])

    if (addressesRes.error) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    if (cartRes.error) {
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    const addresses: CheckoutAddressRow[] = addressesRes.data ?? []
    const defaultAddress: CheckoutAddressRow | null =
      addresses.find((addr: CheckoutAddressRow) => addr.is_default) ??
      addresses[0] ??
      null

    if (!cartRes.data) {
      return {
        success: true,
        data: {
          addresses,
          defaultAddress,
          items: [],
          subtotalInCents: 0,
          shipping: calculateShipping(0),
          totalInCents: 0,
          totalItemsCount: 0,
        },
      }
    }

    const { data: rawItems, error: itemsError } = await supabase
      .from("cart_items")
      .select(
        `
        id,
        product_id,
        variant_id,
        quantity,
        product:products (
          id,
          name,
          sku,
          default_image_url,
          price,
          stock_quantity,
          track_inventory,
          is_active
        ),
        variant:product_variants (
          id,
          name,
          sku,
          image_url,
          price,
          stock_quantity,
          track_inventory,
          is_active
        )
      `
      )
      .eq("cart_id", cartRes.data.id)
      .returns<CheckoutCartItemQueryRow[]>()

    if (itemsError) {
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    const verifiedItems: CheckoutVerifiedItem[] = []
    let subtotalInCents = 0
    let totalItemsCount = 0

    for (const row of rawItems ?? []) {
      const product = row.product
      const variant = row.variant

      if (!product || !product.is_active) continue
      if (row.variant_id && (!variant || !variant.is_active)) continue

      const unitPriceCents = Math.round(
        variant ? Number(variant.price) : Number(product.price)
      )
      const lineTotalCents = unitPriceCents * row.quantity

      subtotalInCents += lineTotalCents
      totalItemsCount += row.quantity

      verifiedItems.push({
        cart_item_id: row.id,
        product_id: product.id,
        variant_id: variant?.id ?? null,
        product_name: product.name,
        variant_name: variant?.name ?? null,
        sku: variant?.sku ?? product.sku ?? null,
        image_url: variant?.image_url ?? product.default_image_url ?? null,
        quantity: row.quantity,
        unit_price_cents: unitPriceCents,
        line_total_cents: lineTotalCents,
        stock_quantity: variant
          ? variant.stock_quantity
          : product.stock_quantity,
        track_inventory: variant
          ? variant.track_inventory
          : product.track_inventory,
      })
    }

    const shipping = calculateShipping(subtotalInCents)
    const totalInCents = subtotalInCents + shipping.deliveryFeeCents

    return {
      success: true,
      data: {
        addresses,
        defaultAddress,
        items: verifiedItems,
        subtotalInCents,
        shipping,
        totalInCents,
        totalItemsCount,
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}