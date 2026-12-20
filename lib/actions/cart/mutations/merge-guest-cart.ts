/**
 * @file lib/actions/cart/mutations/merge-guest-cart.ts
 * @role Merges the guest cookie cart into the signed-in user cart.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<{ mergedCount: number }>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"

import { clearGuestCartCookie, getGuestCartFromCookie } from "../cookie-cart"

const POSTGRES_INT32_MAX = 2_147_483_647

export async function mergeGuestCartToUser(): Promise<
  ApiResult<{ mergedCount: number }>
> {
  const guestItems = await getGuestCartFromCookie()
  if (guestItems.length === 0) {
    return { success: true, data: { mergedCount: 0 } }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    if (authError) {
      console.error("[mergeGuestCartToUser] Auth lookup failed", {
        message: authError.message,
      })
    }
    return { success: false, error: "AUTH_REQUIRED" }
  }

  // 1. جلب سلة المستخدم أو إنشاؤها إن لم توجد
  const { data: existingCart, error: cartSelectError } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (cartSelectError) {
    console.error("[mergeGuestCartToUser] Cart lookup failed", {
      code: cartSelectError.code,
      message: cartSelectError.message,
    })
    return { success: false, error: "CART_LOAD_ERROR" }
  }

  let cartId = existingCart?.id

  if (!cartId) {
    const { data: createdCart, error: createCartError } = await supabase
      .from("carts")
      .insert({ user_id: user.id })
      .select("id")
      .single()

    if (createCartError || !createdCart) {
      console.error("[mergeGuestCartToUser] Cart creation failed", {
        code: createCartError?.code,
        message: createCartError?.message,
      })
      return { success: false, error: "CART_CREATE_ERROR" }
    }

    cartId = createdCart.id
  }

  let mergedCount = 0
  const nowIso = new Date().toISOString()

  // 2. التحقق من كل عنصر ودمجه داخل cart_items
  for (const item of guestItems) {
    const normalizedVariantId = item.variantId ?? null

    const { data: product, error: productError } = await supabase
      .from("products")
      .select("id, is_active, stock_quantity, track_inventory")
      .eq("id", item.productId)
      .eq("is_active", true)
      .maybeSingle()

    if (productError || !product) continue

    // مصدر المخزون: المتغير المحدد، أو المنتج نفسه إن كان بلا متغيرات
    let stockSource: { stock_quantity: number; track_inventory: boolean }

    if (normalizedVariantId !== null) {
      const { data: variant, error: variantError } = await supabase
        .from("product_variants")
        .select("id, product_id, stock_quantity, track_inventory, is_active")
        .eq("id", normalizedVariantId)
        .eq("product_id", item.productId)
        .eq("is_active", true)
        .maybeSingle()

      if (variantError || !variant) continue
      stockSource = variant
    } else {
      const { count, error: variantCountError } = await supabase
        .from("product_variants")
        .select("id", { count: "exact", head: true })
        .eq("product_id", item.productId)

      if (variantCountError || (count ?? 0) > 0) continue
      stockSource = product
    }

    const maxStock = stockSource.track_inventory
      ? Math.max(0, stockSource.stock_quantity)
      : POSTGRES_INT32_MAX

    if (maxStock <= 0) continue

    const qtyToMerge = Math.min(item.quantity, maxStock)

    const existingItemQuery = supabase
      .from("cart_items")
      .select("id, quantity")
      .eq("cart_id", cartId)
      .eq("product_id", item.productId)

    const { data: existingItem, error: existingItemError } = await (
      normalizedVariantId === null
        ? existingItemQuery.is("variant_id", null)
        : existingItemQuery.eq("variant_id", normalizedVariantId)
    ).maybeSingle()

    if (existingItemError) continue

    if (existingItem) {
      const nextQuantity = Math.min(existingItem.quantity + qtyToMerge, maxStock)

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
        variant_id: normalizedVariantId,
        quantity: qtyToMerge,
        created_at: nowIso,
        updated_at: nowIso,
      })

      if (!insertError) mergedCount += 1
    }
  }

  // 3. تحديث وقت السلة ثم حذف كوكي الزائر وإعادة التحقق
  await supabase
    .from("carts")
    .update({ updated_at: nowIso })
    .eq("id", cartId)

  await clearGuestCartCookie()
  revalidatePath("/", "layout")

  return { success: true, data: { mergedCount } }
}