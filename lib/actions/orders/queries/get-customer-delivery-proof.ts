/**
 * @file lib/actions/orders/queries/get-customer-delivery-proof.ts
 * @role Generates signed Proof-of-Delivery QR token and 6-digit backup code for the authenticated order owner.
 * @inputs orderId: string
 * @outputs Promise<ApiResult<DeliveryProofData>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import { createDeliveryProofPayload } from "@/lib/utils/delivery-token"

export interface DeliveryProofData {
  token: string
  backupCode: string
  orderNumber: string
}

export async function getCustomerDeliveryProof(
  orderId: string
): Promise<ApiResult<DeliveryProofData>> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const { data: order, error } = await supabase
    .from("orders")
    .select("id, order_number, user_id, status")
    .eq("id", orderId)
    .single()

  if (error || !order || order.user_id !== user.id) {
    console.error("[getCustomerDeliveryProof] Order lookup failed", {
      code: error?.code,
      message: error?.message,
    })
    return { success: false, error: "ORDER_NOT_FOUND" }
  }

  if (order.status !== "shipped") {
    return { success: false, error: "ORDER_NOT_SHIPPED" }
  }

  const { token, backupCode } = createDeliveryProofPayload(order.id)

  return {
    success: true,
    data: {
      token,
      backupCode,
      orderNumber: order.order_number,
    },
  }
}