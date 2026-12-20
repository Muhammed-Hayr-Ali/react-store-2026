/**
 * @file lib/actions/orders/queries/get-customer-delivery-proof.ts
 * @role Generates signed Proof-of-Delivery QR token and 6-digit backup code for the authenticated order owner.
 * @inputs orderId: string
 * @outputs Promise<ApiResult<DeliveryProofData>>
 */
"use server"

import { z } from "zod"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import { createDeliveryProofPayload } from "@/lib/utils/delivery-token"

export interface DeliveryProofData {
  token: string
  backupCode: string
  orderNumber: string
}

const orderIdSchema = z.string().trim().uuid("INVALID_ORDER_ID")

export async function getCustomerDeliveryProof(
  orderId: string
): Promise<ApiResult<DeliveryProofData>> {
  try {
    const parsedId = orderIdSchema.safeParse(orderId)
    if (!parsedId.success) {
      return { success: false, error: "INVALID_ORDER_ID" }
    }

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
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle<{
        id: string
        order_number: string
        user_id: string
        status: string
      }>()

    if (error) {
      console.error("[getCustomerDeliveryProof] Order lookup failed", {
        orderId: parsedId.data,
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    if (!order) {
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
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}