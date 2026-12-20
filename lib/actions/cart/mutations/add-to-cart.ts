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

const POSTGRES_INT32_MAX = 2_147_483_647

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

  // موازاة التحقق من المنتج/المتغير وجلب الجلسة
  const [resolved, authResult] = await Promise.all([
    resolveValidVariant(supabase, product_id, variant_id),
    supabase.auth.getUser(),
  ])

  if (!resolved) {
    return { success: false, error: "PRODUCT_OR_VARIANT_UNAVAILABLE" }
  }

  const resolvedVariantId = resolved.variantId ?? null
  const maxStock = resolved.trackInventory
    ? Math.max(0, resolved.stockQuantity)
    : POSTGRES_INT32_MAX

  if (maxStock <= 0) {
    return { success: false, error: "OUT_OF_STOCK" }
  }

  const user = authResult.data.user

  // غير المسجّل: إضافة مباشرة إلى الكوكي
  if (!user) {
    try {
      const current = await getGuestCartFromCookie()
      const idx = current.findIndex(
        (i) => i.productId === product_id && i.variantId === resolvedVariantId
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
                variantId: resolvedVariantId,
                quantity: Math.min(qty, maxStock),
              },
            ]

      await setGuestCartCookie(nextItems)
      revalidatePath("/", "layout")
      return { success: true, data: true }
    } catch (error) {
      console.error("[add-to-cart] guest cookie update failed", error)
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  }

  // المسجّل: تنفيذ منطق السلة والعناصر في رحلة واحدة عبر RPC
  const { error: rpcErr } = await supabase.rpc("add_to_user_cart", {
    p_product_id: product_id,
    p_quantity: qty,
    p_max_stock: maxStock,
    p_variant_id: resolvedVariantId ?? undefined,
  })

  if (rpcErr) {
    if (rpcErr.code === "42501") {
      return { success: false, error: "AUTH_REQUIRED" }
    }
    if (rpcErr.code === "P0001") {
      return { success: false, error: "OUT_OF_STOCK" }
    }

    console.error("[add-to-cart] RPC failed", {
      code: rpcErr.code,
      message: rpcErr.message,
    })
    return { success: false, error: "CART_UPDATE_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: true }
}