/**
 * @file lib/actions/cart/mutations/remove-cart-item.ts
 * @role Removes an item from the cart.
 * @inputs input: RemoveCartItemInput
 * @outputs Promise<ApiResult<boolean>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"

import type { RemoveCartItemInput } from "../schemas"
import { updateCartItem } from "./update-cart-item"

// التحقق يتم داخل `updateCartItem`
export async function removeCartItem(
  input: RemoveCartItemInput
): Promise<ApiResult<boolean>> {
  return updateCartItem({ item_id: input.item_id, quantity: 0 })
}
