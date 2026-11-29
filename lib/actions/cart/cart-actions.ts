"use server"

import { revalidatePath } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import {
  getGuestCartFromCookie,
  setGuestCartCookie,
  clearGuestCartCookie,
} from "@/lib/actions/cart/cookie-cart"

export interface AddToCartInput {
  product_id: string
  variant_id?: string | null
  quantity?: number
}

export interface UpdateCartItemInput {
  item_id: string
  quantity: number
}

export interface RemoveCartItemInput {
  item_id: string
}

export interface CartDisplayItem {
  id: string
  product_id: string
  variant_id: string
  quantity: number
  product_name: string
  product_slug: string
  variant_name: string | null
  sku: string
  price: number
  compare_at_price: number | null
  stock_quantity: number
  track_inventory: boolean
  image_url: string | null
  line_total: number
}

export interface CartQueryResult {
  id: string | null
  is_guest: boolean
  items: CartDisplayItem[]
  total_quantity: number
  subtotal: number
}

const GUEST_ITEM_PREFIX = "guest:"

function buildGuestItemId(productId: string, variantId: string): string {
  return `${GUEST_ITEM_PREFIX}${productId}:${variantId}`
}

function parseGuestItemId(
  itemId: string
): { productId: string; variantId: string } | null {
  if (!itemId.startsWith(GUEST_ITEM_PREFIX)) return null
  const raw = itemId.slice(GUEST_ITEM_PREFIX.length)
  const sepIndex = raw.indexOf(":")
  if (sepIndex <= 0) return null

  const productId = raw.slice(0, sepIndex).trim()
  const variantId = raw.slice(sepIndex + 1).trim()
  if (!productId || !variantId) return null

  return { productId, variantId }
}

async function resolveValidVariant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  variantId?: string | null
): Promise<{
  variantId: string
  stockQuantity: number
  trackInventory: boolean
} | null> {
  const { data: product } = await supabase
    .from("products")
    .select("id, is_active")
    .eq("id", productId)
    .eq("is_active", true)
    .maybeSingle()

  if (!product) return null

  if (variantId) {
    const { data: specificVariant } = await supabase
      .from("product_variants")
      .select("id, stock_quantity, track_inventory, is_active")
      .eq("id", variantId)
      .eq("product_id", productId)
      .eq("is_active", true)
      .maybeSingle()

    if (!specificVariant) return null
    return {
      variantId: specificVariant.id,
      stockQuantity: specificVariant.stock_quantity,
      trackInventory: specificVariant.track_inventory,
    }
  }

  const { data: fallbackVariant } = await supabase
    .from("product_variants")
    .select("id, stock_quantity, track_inventory, is_active, sort_order")
    .eq("product_id", productId)
    .eq("is_active", true)
    .order("sort_order", { ascending: true })
    .limit(1)
    .maybeSingle()

  if (!fallbackVariant) return null
  return {
    variantId: fallbackVariant.id,
    stockQuantity: fallbackVariant.stock_quantity,
    trackInventory: fallbackVariant.track_inventory,
  }
}

export async function addToCart(
  input: AddToCartInput
): Promise<ApiResult<boolean>> {
  const qty = Math.max(1, Math.floor(Number(input.quantity ?? 1) || 1))
  const supabase = await createClient()

  const resolved = await resolveValidVariant(
    supabase,
    input.product_id,
    input.variant_id
  )
  if (!resolved) {
    return { success: false, error: "PRODUCT_OR_VARIANT_UNAVAILABLE" }
  }

  const maxStock = resolved.trackInventory
    ? Math.max(0, resolved.stockQuantity)
    : Number.MAX_SAFE_INTEGER

  if (maxStock <= 0) {
    return { success: false, error: "OUT_OF_STOCK" }
  }

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const current = await getGuestCartFromCookie()
    const idx = current.findIndex(
      (i) => i.productId === input.product_id && i.variantId === resolved.variantId
    )

    const nextItems =
      idx >= 0
        ? current.map((item, i) =>
            i === idx
              ? {
                  ...item,
                  quantity: Math.min(item.quantity + qty, maxStock),
                }
              : item
          )
        : [
            ...current,
            {
              productId: input.product_id,
              variantId: resolved.variantId,
              quantity: Math.min(qty, maxStock),
            },
          ]

    await setGuestCartCookie(nextItems)
    revalidatePath("/", "layout")
    return { success: true, data: true }
  }

  const { data: existingCart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  let cartId = existingCart?.id

  if (!cartId) {
    const { data: created, error: createErr } = await supabase
      .from("carts")
      .insert({ user_id: user.id })
      .select("id")
      .single()

    if (createErr || !created) {
      return {
        success: false,
        error: createErr?.message ?? "FAILED_TO_CREATE_CART",
      }
    }
    cartId = created.id
  }

  const nowIso = new Date().toISOString()
  const { data: existingItem } = await supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("cart_id", cartId)
    .eq("product_id", input.product_id)
    .eq("variant_id", resolved.variantId)
    .maybeSingle()

  if (existingItem) {
    const nextQty = Math.min(existingItem.quantity + qty, maxStock)
    const { error: updErr } = await supabase
      .from("cart_items")
      .update({ quantity: nextQty, updated_at: nowIso })
      .eq("id", existingItem.id)
      .eq("cart_id", cartId)

    if (updErr) return { success: false, error: updErr.message }
  } else {
    const { error: insErr } = await supabase.from("cart_items").insert({
      cart_id: cartId,
      product_id: input.product_id,
      variant_id: resolved.variantId,
      quantity: Math.min(qty, maxStock),
      created_at: nowIso,
      updated_at: nowIso,
    })

    if (insErr) return { success: false, error: insErr.message }
  }

  await supabase.from("carts").update({ updated_at: nowIso }).eq("id", cartId)
  revalidatePath("/", "layout")
  return { success: true, data: true }
}

export async function updateCartItem(
  input: UpdateCartItemInput
): Promise<ApiResult<boolean>> {
  const nextQty = Math.floor(Number(input.quantity) || 0)
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const parsed = parseGuestItemId(input.item_id)
    if (!parsed) {
      return { success: false, error: "INVALID_CART_ITEM" }
    }

    const current = await getGuestCartFromCookie()
    if (nextQty <= 0) {
      const filtered = current.filter(
        (i) =>
          !(i.productId === parsed.productId && i.variantId === parsed.variantId)
      )
      await setGuestCartCookie(filtered)
      revalidatePath("/", "layout")
      return { success: true, data: true }
    }

    const resolved = await resolveValidVariant(
      supabase,
      parsed.productId,
      parsed.variantId
    )
    if (!resolved) {
      return { success: false, error: "VARIANT_UNAVAILABLE" }
    }

    const maxStock = resolved.trackInventory
      ? Math.max(0, resolved.stockQuantity)
      : nextQty

    const updated = current.map((i) =>
      i.productId === parsed.productId && i.variantId === parsed.variantId
        ? { ...i, quantity: Math.min(nextQty, Math.max(1, maxStock)) }
        : i
    )

    await setGuestCartCookie(updated)
    revalidatePath("/", "layout")
    return { success: true, data: true }
  }

  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (!cart) {
    return { success: true, data: true }
  }

  const nowIso = new Date().toISOString()

  if (nextQty <= 0) {
    const { error: delErr } = await supabase
      .from("cart_items")
      .delete()
      .eq("id", input.item_id)
      .eq("cart_id", cart.id)

    if (delErr) return { success: false, error: delErr.message }
  } else {
    const { data: targetItem, error: itemErr } = await supabase
      .from("cart_items")
      .select("id, product_id, variant_id")
      .eq("id", input.item_id)
      .eq("cart_id", cart.id)
      .maybeSingle()

    if (itemErr || !targetItem) {
      return { success: false, error: "CART_ITEM_NOT_FOUND" }
    }

    const resolved = await resolveValidVariant(
      supabase,
      targetItem.product_id,
      targetItem.variant_id
    )
    if (!resolved) {
      return { success: false, error: "VARIANT_UNAVAILABLE" }
    }

    const maxStock = resolved.trackInventory
      ? Math.max(0, resolved.stockQuantity)
      : nextQty

    const clampedQty = Math.min(nextQty, Math.max(1, maxStock))

    const { error: updErr } = await supabase
      .from("cart_items")
      .update({ quantity: clampedQty, updated_at: nowIso })
      .eq("id", targetItem.id)
      .eq("cart_id", cart.id)

    if (updErr) return { success: false, error: updErr.message }
  }

  await supabase.from("carts").update({ updated_at: nowIso }).eq("id", cart.id)
  revalidatePath("/", "layout")
  return { success: true, data: true }
}

export async function removeCartItem(
  input: RemoveCartItemInput
): Promise<ApiResult<boolean>> {
  return updateCartItem({
    item_id: input.item_id,
    quantity: 0,
  })
}

export async function clearCart(): Promise<ApiResult<boolean>> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    await clearGuestCartCookie()
    revalidatePath("/", "layout")
    return { success: true, data: true }
  }

  const { data: cart } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (cart) {
    await supabase.from("cart_items").delete().eq("cart_id", cart.id)
    await supabase
      .from("carts")
      .update({ updated_at: new Date().toISOString() })
      .eq("id", cart.id)
  }

  revalidatePath("/", "layout")
  return { success: true, data: true }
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
    variantId: string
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
      return { success: false, error: cartErr.message }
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
      return { success: false, error: itemsErr.message }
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
  const variantIds = Array.from(new Set(rawEntries.map((e) => e.variantId)))

  const [{ data: products }, { data: variants }, { data: images }] =
    await Promise.all([
      supabase
        .from("products")
        .select("id, name, slug, is_active")
        .in("id", productIds)
        .eq("is_active", true),
      supabase
        .from("product_variants")
        .select(
          "id, product_id, name, sku, price, compare_at_price, stock_quantity, track_inventory, is_active"
        )
        .in("id", variantIds)
        .eq("is_active", true),
      supabase
        .from("product_images")
        .select("product_id, variant_id, url, is_primary, sort_order")
        .in("product_id", productIds)
        .order("is_primary", { ascending: false })
        .order("sort_order", { ascending: true }),
    ])

  const productMap = new Map((products ?? []).map((p) => [p.id, p]))
  const variantMap = new Map((variants ?? []).map((v) => [v.id, v]))

  const items: CartDisplayItem[] = []

  for (const entry of rawEntries) {
    const product = productMap.get(entry.productId)
    const variant = variantMap.get(entry.variantId)

    if (!product || !variant || variant.product_id !== product.id) continue

    const clampedQty = variant.track_inventory
      ? Math.min(entry.quantity, Math.max(0, variant.stock_quantity))
      : entry.quantity

    if (clampedQty <= 0) continue

    const matchedImage =
      (images ?? []).find(
        (img) => img.product_id === product.id && img.variant_id === variant.id
      ) ?? (images ?? []).find((img) => img.product_id === product.id)

    const unitPrice = Number(variant.price) || 0
    const lineTotal = unitPrice * clampedQty

    items.push({
      id: entry.id,
      product_id: product.id,
      variant_id: variant.id,
      quantity: clampedQty,
      product_name: product.name,
      product_slug: product.slug,
      variant_name: variant.name,
      sku: variant.sku,
      price: unitPrice,
      compare_at_price:
        variant.compare_at_price !== null
          ? Number(variant.compare_at_price)
          : null,
      stock_quantity: variant.stock_quantity,
      track_inventory: variant.track_inventory,
      image_url: matchedImage?.url ?? null,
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