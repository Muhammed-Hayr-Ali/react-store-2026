/**
 * @file lib/actions/cart/queries/get-cart.ts
 * @role Retrieves the current guest or user cart with product details and normalized SYP pricing.
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { resolveProductImageUrl } from "@/lib/actions/products/types"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { createClient } from "@/lib/database/supabase/server"

import { getGuestCartFromCookie } from "../cookie-cart"
import type { CartDisplayItem, CartQueryResult } from "../types"
import { buildGuestItemId, normalizePricingCurrency } from "@/lib/actions/cart/utils"
interface CartItemRow {
  id: string
  product_id: string
  variant_id: string | null
  quantity: number
  created_at: string | null
}

function emptyCartResult(
  id: string | null,
  isGuest: boolean
): ApiResult<CartQueryResult> {
  return {
    success: true,
    data: {
      id,
      is_guest: isGuest,
      items: [],
      total_quantity: 0,
      subtotal: 0,
    },
  }
}

/** Same title as the quick-shop picker: attribute values, else the name. */
function getVariantTitle(variant: {
  name: string | null
  attributes: unknown
}): string | null {
  const { attributes } = variant
  const values =
    attributes && typeof attributes === "object" && !Array.isArray(attributes)
      ? Object.values(attributes)
          .map((value) => String(value ?? "").trim())
          .filter(Boolean)
      : []

  return values.join(" · ") || variant.name?.trim() || null
}

export async function getCart(): Promise<ApiResult<CartQueryResult>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  let cartId: string | null = null
  let rawEntries: Array<{
    id: string
    productId: string
    variantId: string | null
    quantity: number
  }> = []

  if (!user) {
    try {
      const guestItems = await getGuestCartFromCookie()
      rawEntries = guestItems.map((item) => ({
        id: buildGuestItemId(item.productId, item.variantId),
        productId: item.productId,
        variantId: item.variantId,
        quantity: item.quantity,
      }))
    } catch (error) {
      console.error("[get-cart] Failed to read guest cart cookie", error)
      rawEntries = []
    }
  } else {
    const { data: cart, error: cartErr } = await supabase
      .from("carts")
      .select(
        `
        id,
        cart_items (
          id,
          product_id,
          variant_id,
          quantity,
          created_at
        )
      `
      )
      .eq("user_id", user.id)
      .maybeSingle()

    if (cartErr) {
      console.error("[get-cart] Failed to load the cart", {
        code: cartErr.code,
        message: cartErr.message,
      })
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    if (!cart) {
      return emptyCartResult(null, false)
    }

    cartId = cart.id

    const dbItems = ((cart as { cart_items?: CartItemRow[] }).cart_items ?? [])
      .slice()
      .sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? ""))

    rawEntries = dbItems.map((row) => ({
      id: row.id,
      productId: row.product_id,
      variantId: row.variant_id,
      quantity: row.quantity,
    }))
  }

  if (rawEntries.length === 0) {
    return emptyCartResult(cartId, !user)
  }

  const productIds = Array.from(new Set(rawEntries.map((e) => e.productId)))
  const variantIds = Array.from(
    new Set(
      rawEntries
        .map((e) => e.variantId)
        .filter((id): id is string => id !== null)
    )
  )
  const productIdsNeedingVariantCheck = Array.from(
    new Set(
      rawEntries.filter((e) => e.variantId === null).map((e) => e.productId)
    )
  )

  const variantsQuery =
    variantIds.length > 0
      ? supabase
          .from("product_variants")
          .select(
            "id, product_id, name, attributes, sku, price, pricing_currency, compare_at_price, stock_quantity, track_inventory, is_active, image_url"
          )
          .in("id", variantIds)
          .eq("is_active", true)
      : Promise.resolve({ data: [], error: null })

  const simpleProductVariantsQuery =
    productIdsNeedingVariantCheck.length > 0
      ? supabase
          .from("product_variants")
          .select("product_id")
          .in("product_id", productIdsNeedingVariantCheck)
      : Promise.resolve({ data: [], error: null })

  const [
    { data: products, error: productsErr },
    { data: activeVariants, error: variantsErr },
    { data: variantProducts, error: simpleCheckErr },
    rateRes,
  ] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, slug, is_active, default_image_url, sku, price, pricing_currency, compare_at_price, stock_quantity, track_inventory"
      )
      .in("id", productIds)
      .eq("is_active", true),
    variantsQuery,
    simpleProductVariantsQuery,
    getStoreExchangeRate(),
  ])

  const queryError = productsErr ?? variantsErr ?? simpleCheckErr
  if (queryError) {
    console.error("[get-cart] Failed to load cart product details", {
      code: queryError.code,
      message: queryError.message,
    })
    return { success: false, error: "CART_LOAD_ERROR" }
  }

  const rawRate = rateRes.success ? Number(rateRes.data?.store_rate ?? 0) : 0
  const storeRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : null

  const productMap = new Map((products ?? []).map((p) => [p.id, p]))
  const variantMap = new Map((activeVariants ?? []).map((v) => [v.id, v]))
  const productIdsWithVariants = new Set(
    (variantProducts ?? []).map((v) => v.product_id)
  )

  const items: CartDisplayItem[] = []

  for (const entry of rawEntries) {
    const product = productMap.get(entry.productId)
    if (!product) continue

    let variant = null
    if (entry.variantId !== null) {
      variant = variantMap.get(entry.variantId) ?? null
      if (!variant || variant.product_id !== product.id) continue
    } else if (productIdsWithVariants.has(product.id)) {
      continue
    }

    const source = variant ?? product
    const clampedQty = source.track_inventory
      ? Math.min(entry.quantity, Math.max(0, source.stock_quantity))
      : entry.quantity

    if (clampedQty <= 0) continue

    const productCurrency = normalizePricingCurrency(
      (product as { pricing_currency?: unknown }).pricing_currency,
      "SYP"
    )
    const pricingCurrency = normalizePricingCurrency(
      (source as { pricing_currency?: unknown }).pricing_currency,
      productCurrency
    )

    const sourcePrice = Number(source.price) || 0
    const canConvertUsd = pricingCurrency === "USD" && storeRate !== null
    const unitPrice = canConvertUsd
      ? Math.ceil(sourcePrice * storeRate)
      : Math.round(sourcePrice)
    const exchangeRateUsed = canConvertUsd ? storeRate : null
    const lineTotal = unitPrice * clampedQty

    const compareAtRaw =
      source.compare_at_price != null ? Number(source.compare_at_price) : null
    const compareAtPrice =
      compareAtRaw != null
        ? canConvertUsd
          ? Math.ceil(compareAtRaw * storeRate)
          : Math.round(compareAtRaw)
        : null

    items.push({
      id: entry.id,
      product_id: product.id,
      variant_id: variant?.id ?? null,
      quantity: clampedQty,
      product_name: product.name,
      product_slug: product.slug,
      variant_name: variant ? getVariantTitle(variant) : null,
      sku: source.sku,
      price: unitPrice,
      pricing_currency: pricingCurrency,
      source_price: sourcePrice,
      exchange_rate_used: exchangeRateUsed,
      compare_at_price: compareAtPrice,
      stock_quantity: source.stock_quantity,
      track_inventory: source.track_inventory,
      image_url: resolveProductImageUrl(product, variant),
      line_total: lineTotal,
    })
  }

  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0)
  const subtotal = items.reduce((sum, item) => sum + item.line_total, 0)

  return {
    success: true,
    data: {
      id: cartId,
      is_guest: !user,
      items,
      total_quantity: totalQuantity,
      subtotal,
    },
  }
}