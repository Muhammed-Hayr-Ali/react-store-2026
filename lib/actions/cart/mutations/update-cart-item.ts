/**
 * @file lib/actions/cart/mutations/update-cart-item.ts
 * @role Sets the quantity of a cart item; zero or less deletes it.
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { getGuestCartFromCookie, setGuestCartCookie } from "../cookie-cart"
import { updateCartItemSchema, type UpdateCartItemInput } from "../schemas"
import {
  parseGuestItemId,
  resolveValidVariant,
  type ResolvedVariantResult,
} from "../utils"

const POSTGRES_INT32_MAX = 2_147_483_647

type CartMutationErrorCode = "VARIANT_UNAVAILABLE" | "OUT_OF_STOCK"

function resolveClampedQuantity(
  nextQty: number,
  resolved: ResolvedVariantResult | null,
  expectedVariantId: string | null
):
  | { ok: true; quantity: number }
  | { ok: false; error: CartMutationErrorCode } {
  if (!resolved || resolved.variantId !== expectedVariantId) {
    return { ok: false, error: "VARIANT_UNAVAILABLE" }
  }

  const maxStock = resolved.trackInventory
    ? Math.max(0, resolved.stockQuantity)
    : POSTGRES_INT32_MAX

  if (resolved.trackInventory && maxStock <= 0) {
    return { ok: false, error: "OUT_OF_STOCK" }
  }

  return { ok: true, quantity: Math.min(nextQty, maxStock) }
}

export async function updateCartItem(
  input: UpdateCartItemInput
): Promise<ApiResult<boolean>> {
  const validation = updateCartItemSchema.safeParse(input)
  if (!validation.success) {
    console.error("[update-cart-item] validation failed", validation.error)
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { item_id, quantity: nextQty } = validation.data
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    const parsed = parseGuestItemId(item_id)
    if (!parsed) {
      return { success: false, error: "INVALID_CART_ITEM" }
    }

    try {
      const current = await getGuestCartFromCookie()
      if (nextQty <= 0) {
        const filtered = current.filter(
          (i) =>
            !(
              i.productId === parsed.productId &&
              i.variantId === parsed.variantId
            )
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
      const clamped = resolveClampedQuantity(nextQty, resolved, parsed.variantId)
      if (!clamped.ok) {
        return { success: false, error: clamped.error }
      }

      const updated = current.map((i) =>
        i.productId === parsed.productId && i.variantId === parsed.variantId
          ? { ...i, quantity: clamped.quantity }
          : i
      )

      await setGuestCartCookie(updated)
      revalidatePath("/", "layout")
      return { success: true, data: true }
    } catch (error) {
      console.error("[update-cart-item] guest cookie update failed", error)
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  }

  const { data: cart, error: cartErr } = await supabase
    .from("carts")
    .select("id")
    .eq("user_id", user.id)
    .maybeSingle()

  if (cartErr) {
    console.error("[update-cart-item] Failed to load user cart", {
      code: cartErr.code,
      message: cartErr.message,
    })
    return { success: false, error: "CART_LOAD_ERROR" }
  }

  if (!cart) {
    return { success: true, data: true }
  }

  const nowIso = new Date().toISOString()

  if (nextQty <= 0) {
    const { error: delErr } = await supabase
      .from("cart_items")
      .delete()
      .eq("id", item_id)
      .eq("cart_id", cart.id)

    if (delErr) {
      console.error("[update-cart-item] Failed to delete the cart item", {
        code: delErr.code,
        message: delErr.message,
      })
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  } else {
    const { data: targetItem, error: itemErr } = await supabase
      .from("cart_items")
      .select("id, product_id, variant_id")
      .eq("id", item_id)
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
    const clamped = resolveClampedQuantity(
      nextQty,
      resolved,
      targetItem.variant_id
    )
    if (!clamped.ok) {
      return { success: false, error: clamped.error }
    }

    const { error: updErr } = await supabase
      .from("cart_items")
      .update({ quantity: clamped.quantity, updated_at: nowIso })
      .eq("id", targetItem.id)
      .eq("cart_id", cart.id)

    if (updErr) {
      console.error(
        "[update-cart-item] Failed to update the cart item quantity",
        {
          code: updErr.code,
          message: updErr.message,
        }
      )
      return { success: false, error: "CART_UPDATE_ERROR" }
    }
  }

  const { error: cartUpdErr } = await supabase
    .from("carts")
    .update({ updated_at: nowIso })
    .eq("id", cart.id)

  if (cartUpdErr) {
    console.error("[update-cart-item] Failed to touch cart timestamp", {
      code: cartUpdErr.code,
      message: cartUpdErr.message,
    })
  }

  revalidatePath("/", "layout")
  return { success: true, data: true }
}