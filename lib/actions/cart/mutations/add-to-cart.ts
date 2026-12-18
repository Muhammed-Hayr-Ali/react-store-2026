/**
 * @file lib/actions/cart/mutations/add-to-cart.ts
 * @role Adds a product or variant to the guest or user cart.
 * @inputs input: AddToCartInput
 * @outputs Promise<ApiResult<boolean>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { getGuestCartFromCookie, setGuestCartCookie } from "../cookie-cart"
import { addToCartSchema, type AddToCartInput } from "../schemas"
import { resolveValidVariant } from "../utils"

export async function addToCart(
  input: AddToCartInput
): Promise<ApiResult<boolean>> {
  const validation = addToCartSchema.safeParse(input)
  if (!validation.success) {
    console.error("[add-to-cart] validation failed", validation.error)
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { product_id, variant_id, quantity: qty } = validation.data
  const supabase = await createClient()

  // تشغيل التحقق من المنتج/المتغير وجلب الجلسة بالتوازي لتقليل زمن الانتظار
  const [resolved, authResult] = await Promise.all([
    resolveValidVariant(supabase, product_id, variant_id),
    supabase.auth.getUser(),
  ])

  if (!resolved) {
    return { success: false, error: "PRODUCT_OR_VARIANT_UNAVAILABLE" }
  }

  const maxStock = resolved.trackInventory
    ? Math.max(0, resolved.stockQuantity)
    : Number.MAX_SAFE_INTEGER

  if (maxStock <= 0) {
    return { success: false, error: "OUT_OF_STOCK" }
  }

  const user = authResult.data.user

  // غير المسجّل: إضافة مباشرة إلى الكوكي
  if (!user) {
    const current = await getGuestCartFromCookie()
    const idx = current.findIndex(
      (i) => i.productId === product_id && i.variantId === resolved.variantId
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
              productId: product_id,
              variantId: resolved.variantId,
              quantity: Math.min(qty, maxStock),
            },
          ]

    await setGuestCartCookie(nextItems)
    revalidatePath("/", "layout")
    return { success: true, data: true }
  }

  // المسجّل: جلب أو إنشاء السلة بأقل عدد ممكن من الاستعلامات
  const { data: existingCart, error: cartErr } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (cartErr) {
    console.error("[add-to-cart] Failed to load the cart", {
      code: cartErr.code,
      message: cartErr.message,
    })
    return { success: false, error: "CART_CREATE_ERROR" }
  }

  let cartId = existingCart?.id

  if (!cartId) {
    const { data: created, error: createErr } = await supabase
      .from("carts")
      .insert({ user_id: user.id })
      .select("id")
      .single()

    if (createErr || !created) {
      console.error("[add-to-cart] Failed to create the cart", {
        code: createErr?.code,
        message: createErr?.message,
      })
      return { success: false, error: "CART_CREATE_ERROR" }
    }
    cartId = created.id
  }

  const existingItemQuery = supabase
    .from("cart_items")
    .select("id, quantity")
    .eq("cart_id", cartId)
    .eq("product_id", product_id)

  const { data: existingItem } = await (
    resolved.variantId === null
      ? existingItemQuery.is("variant_id", null)
      : existingItemQuery.eq("variant_id", resolved.variantId)
  ).maybeSingle()

  if (existingItem) {
    const nextQty = Math.min(existingItem.quantity + qty, maxStock)
    const { error: updErr } = await supabase
      .from("cart_items")
      .update({ quantity: nextQty })
      .eq("id", existingItem.id)
      .eq("cart_id", cartId)

    if (updErr) {
      console.error("[add-to-cart] Failed to update the cart item", {
        code: updErr.code,
        message: updErr.message,
      })
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  } else {
    const { error: insErr } = await supabase.from("cart_items").insert({
      cart_id: cartId,
      product_id: product_id,
      variant_id: resolved.variantId,
      quantity: Math.min(qty, maxStock),
    })

    if (insErr) {
      console.error("[add-to-cart] Failed to insert the cart item", {
        code: insErr.code,
        message: insErr.message,
      })
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  }

  revalidatePath("/", "layout")
  return { success: true, data: true }
}