/**
 * @file lib/actions/orders/queries/check-order-delivery-status.ts
 * @role Polls the current delivery status of a customer's order while the QR modal is open.
 * @inputs orderId: string
 * @outputs Promise<ApiResult<{ status: OrderStatus }>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import type { OrderStatus } from "../types"

export async function checkOrderDeliveryStatus(
  orderId: string
): Promise<ApiResult<{ status: OrderStatus }>> {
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
    .eq("id", orderId)
    .eq("user_id", user.id)
    .single()

  if (error || !order) {
    return { success: false, error: "ORDER_NOT_FOUND" }
  }

  return {
    success: true,
    data: { status: order.status as OrderStatus },
  }
}