/**
 * @file lib/actions/cart/queries/get-cart.ts
 * @role Retrieves the current guest or user cart with product details.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<CartQueryResult>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { resolveProductImageUrl } from "@/lib/actions/products/types"
import { createClient } from "@/lib/database/supabase/server"

import { getGuestCartFromCookie } from "../cookie-cart"
import type { CartDisplayItem, CartQueryResult } from "../types"
import { buildGuestItemId } from "../utils"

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
    const guestItems = await getGuestCartFromCookie()
    rawEntries = guestItems.map((item) => ({
      id: buildGuestItemId(item.productId, item.variantId),
      productId: item.productId,
      variantId: item.variantId,
      quantity: item.quantity,
    }))
  } else {
    const { data: cart, error: cartErr } = await supabase
      .from("carts")
      .select("id")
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
      return {
        success: true,
        data: {
          id: null,
          is_guest: false,
          items: [],
          total_quantity: 0,
          subtotal: 0,
        },
      }
    }

    cartId = cart.id

    const { data: dbItems, error: itemsErr } = await supabase
      .from("cart_items")
      .select("id, product_id, variant_id, quantity")
      .eq("cart_id", cart.id)
      .order("created_at", { ascending: true })

    if (itemsErr) {
      console.error("[get-cart] Failed to load the cart items", {
        code: itemsErr.code,
        message: itemsErr.message,
      })
      return { success: false, error: "CART_LOAD_ERROR" }
    }

    rawEntries = (dbItems ?? []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      variantId: row.variant_id,
      quantity: row.quantity,
    }))
  }

  if (rawEntries.length === 0) {
    return {
      success: true,
      data: {
        id: cartId,
        is_guest: !user,
        items: [],
        total_quantity: 0,
        subtotal: 0,
      },
    }
  }

  const productIds = Array.from(new Set(rawEntries.map((e) => e.productId)))

  const [
    { data: products, error: productsErr },
    { data: variants, error: variantsErr },
  ] = await Promise.all([
    supabase
      .from("products")
      .select(
        "id, name, slug, is_active, default_image_url, sku, price, compare_at_price, stock_quantity, track_inventory"
      )
      .in("id", productIds)
      .eq("is_active", true),
    // كل متغيرات المنتجات (حتى المعطلة) لتمييز المنتج البسيط
    supabase
      .from("product_variants")
      .select(
        "id, product_id, name, sku, price, compare_at_price, stock_quantity, track_inventory, is_active, image_url"
      )
      .in("product_id", productIds),
  ])

  const queryError = productsErr ?? variantsErr
  if (queryError) {
    console.error("[get-cart] Failed to load cart product details", {
      code: queryError.code,
      message: queryError.message,
    })
    return { success: false, error: "CART_LOAD_ERROR" }
  }

  const productMap = new Map((products ?? []).map((p) => [p.id, p]))
  const variantMap = new Map(
    (variants ?? []).filter((v) => v.is_active).map((v) => [v.id, v])
  )
  const productIdsWithVariants = new Set(
    (variants ?? []).map((v) => v.product_id)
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

    // مصدر السعر والمخزون: المتغير إن وُجد، وإلا المنتج
    const source = variant ?? product

    const clampedQty = source.track_inventory
      ? Math.min(entry.quantity, Math.max(0, source.stock_quantity))
      : entry.quantity

    if (clampedQty <= 0) continue

    const unitPrice = Number(source.price) || 0
    const lineTotal = unitPrice * clampedQty

    items.push({
      id: entry.id,
      product_id: product.id,
      variant_id: variant?.id ?? null,
      quantity: clampedQty,
      product_name: product.name,
      product_slug: product.slug,
      variant_name: variant?.name ?? null,
      sku: source.sku,
      price: unitPrice,
      compare_at_price:
        source.compare_at_price !== null
          ? Number(source.compare_at_price)
          : null,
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
