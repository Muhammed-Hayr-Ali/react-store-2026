"use server"

import { createClient } from "@/lib/database/supabase/server"
import {
  clearGuestCartCookie,
  getGuestCartFromCookie,
} from "@/lib/actions/cart/cookie-cart"

export interface MergeGuestCartResult {
  ok: boolean
  mergedCount: number
  error?: string
}

export async function mergeGuestCartToUser(): Promise<MergeGuestCartResult> {
  const guestItems = await getGuestCartFromCookie()
  if (guestItems.length === 0) {
    return { ok: true, mergedCount: 0 }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { ok: false, mergedCount: 0, error: "Unauthorized" }
  }

  // 1. جلب سلة المستخدم أو إنشاؤها إن لم توجد
  const { data: existingCart, error: cartSelectError } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (cartSelectError) {
    return { ok: false, mergedCount: 0, error: cartSelectError.message }
  }

  let cartId = existingCart?.id

  if (!cartId) {
    const { data: createdCart, error: createCartError } = await supabase
      .from("carts")
      .insert({ user_id: user.id })
      .select("id")
      .single()

    if (createCartError || !createdCart) {
      return {
        ok: false,
        mergedCount: 0,
        error: createCartError?.message ?? "Failed to create cart",
      }
    }

    cartId = createdCart.id
  }

  let mergedCount = 0
  const nowIso = new Date().toISOString()

  // 2. التحقق من كل عنصر ودمجه داخل cart_items
  for (const item of guestItems) {
    const { data: product } = await supabase
      .from("products")
      .select("id, is_active, stock_quantity, track_inventory")
      .eq("id", item.productId)
      .eq("is_active", true)
      .maybeSingle()

    if (!product) continue

    // مصدر المخزون: المتغير المحدد، أو المنتج نفسه إن كان بلا متغيرات
    let stockSource: { stock_quantity: number; track_inventory: boolean }

    if (item.variantId !== null) {
      const { data: variant } = await supabase
        .from("product_variants")
        .select("id, product_id, stock_quantity, track_inventory, is_active")
        .eq("id", item.variantId)
        .eq("product_id", item.productId)
        .eq("is_active", true)
        .maybeSingle()

      if (!variant) continue
      stockSource = variant
    } else {
      const { count, error: variantCountError } = await supabase
        .from("product_variants")
        .select("id", { count: "exact", head: true })
        .eq("product_id", item.productId)

      if (variantCountError || count !== 0) continue
      stockSource = product
    }

    const maxStock = stockSource.track_inventory
      ? Math.max(0, stockSource.stock_quantity)
      : item.quantity

    if (maxStock <= 0) continue

    const qtyToMerge = Math.min(item.quantity, maxStock)

    const existingItemQuery = supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("product_id", item.productId)

    const { data: existingItem, error: existingItemError } = await (
      item.variantId === null
        ? existingItemQuery.is("variant_id", null)
        : existingItemQuery.eq("variant_id", item.variantId)
    ).maybeSingle()

    if (existingItemError) continue

    if (existingItem) {
      const nextQuantity = stockSource.track_inventory
        ? Math.min(existingItem.quantity + qtyToMerge, maxStock)
        : existingItem.quantity + qtyToMerge

      const { error: updateError } = await supabase
        .from("cart_items")
        .update({
          quantity: nextQuantity,
          updated_at: nowIso,
        })
        .eq("id", existingItem.id)
        .eq("cart_id", cartId)

      if (!updateError) mergedCount += 1
    } else {
      const { error: insertError } = await supabase.from("cart_items").insert({
        cart_id: cartId,
        product_id: item.productId,
        variant_id: item.variantId,
        quantity: qtyToMerge,
        created_at: nowIso,
        updated_at: nowIso,
      })

      if (!insertError) mergedCount += 1
    }
  }

  // 3. تحديث وقت السلة ثم حذف كوكي الزائر
  await supabase
    .from("carts")
    .update({ updated_at: nowIso })
    .eq("id", cartId)

  await clearGuestCartCookie()

  return { ok: true, mergedCount }
}