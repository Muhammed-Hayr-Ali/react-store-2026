"use server"

/**
 * @file lib/actions/orders/queries/check-order-delivery-status.ts
 * @role Polls the current delivery status of a customer's order while the QR modal is open.
 * @inputs orderId: string
 * @outputs Promise<ApiResult<{ status: OrderStatus }>>
 */

import { z } from "zod"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import { ORDER_STATUSES, type OrderStatus } from "../types"

const orderIdSchema = z.string().trim().uuid("INVALID_ORDER_ID")

function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value)
}

export async function checkOrderDeliveryStatus(
  orderId: string
): Promise<ApiResult<{ status: OrderStatus }>> {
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
      .select("status")
      .eq("id", parsedId.data)
      .eq("user_id", user.id)
      .maybeSingle<{ status: string }>()

    if (error) {
      console.error("[checkOrderDeliveryStatus] Query failed", {
        orderId: parsedId.data,
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    if (!order) {
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    if (!isOrderStatus(order.status)) {
      console.error("[checkOrderDeliveryStatus] Unexpected order status", {
        orderId: parsedId.data,
        status: order.status,
      })
      return { success: false, error: "UNEXPECTED_ERROR" }
    }

    return {
      success: true,
      data: { status: order.status },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}