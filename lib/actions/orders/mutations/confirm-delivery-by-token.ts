/**
 * @file lib/actions/orders/mutations/confirm-delivery-by-token.ts
 * @role Marks a shipped order as delivered after verifying the single-use signed token and courier permissions.
 * @inputs input: ConfirmDeliveryInput
 * @outputs Promise<ApiResult<{ orderNumber: string }>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"
import {
  createDeliveryProofPayload,
  verifyDeliveryToken,
} from "@/lib/utils/delivery-token"

const confirmDeliverySchema = z.object({
  token: z.string().trim().min(1),
  backupCode: z.string().trim().optional(),
})

export type ConfirmDeliveryInput = z.infer<typeof confirmDeliverySchema>

export async function confirmDeliveryByToken(
  input: ConfirmDeliveryInput
): Promise<ApiResult<{ orderNumber: string }>> {
  const validation = confirmDeliverySchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const denied = await requirePermission([
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.MANAGE_ORDERS,
  ])
  if (denied) return denied

  const { token, backupCode } = validation.data
  const { valid, orderId } = verifyDeliveryToken(token)

  if (!valid || !orderId) {
    return { success: false, error: "INVALID_DELIVERY_TOKEN" }
  }

  if (backupCode) {
    const expected = createDeliveryProofPayload(orderId)
    if (backupCode !== expected.backupCode) {
      return { success: false, error: "INVALID_BACKUP_CODE" }
    }
  }

  const supabase = await createClient()

  const { data: order, error: fetchError } = await supabase
    .from("orders")
    .select("id, order_number, status")
    .eq("id", orderId)
    .maybeSingle()

  if (fetchError) {
    console.error("[confirmDeliveryByToken] Order fetch failed", {
      code: fetchError.code,
      message: fetchError.message,
    })
    return { success: false, error: "ORDER_NOT_FOUND" }
  }

  if (!order) {
    return { success: false, error: "ORDER_NOT_FOUND" }
  }

  if (order.status === "delivered") {
    return { success: false, error: "ORDER_ALREADY_DELIVERED" }
  }

  if (order.status !== "shipped") {
    return { success: false, error: "ORDER_NOT_SHIPPED" }
  }

  const nowIso = new Date().toISOString()

  const { data: updatedOrder, error: updateError } = await supabase
    .from("orders")
    .update({
      status: "delivered",
      updated_at: nowIso,
    })
    .eq("id", order.id)
    .eq("status", "shipped")
    .select("id")
    .maybeSingle()

  if (updateError) {
    console.error("[confirmDeliveryByToken] Database update failed", {
      code: updateError.code,
      message: updateError.message,
    })
    return { success: false, error: "UPDATE_ORDER_FAILED" }
  }

  if (!updatedOrder) {
    return { success: false, error: "ORDER_NOT_SHIPPED" }
  }

  revalidatePath("/", "layout")
  revalidatePath("/account/orders")
  revalidatePath(`/account/orders/${order.id}`)

  return {
    success: true,
    data: { orderNumber: order.order_number },
  }
}