/**
 * @file lib/actions/orders/queries/get-delivery-order-by-token.ts
 * @role Verifies the signed QR token and fetches order handover details for authorized couriers.
 * @inputs token: string
 * @outputs Promise<ApiResult<DeliveryOrderPreview>>
 */
"use server"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import { verifyDeliveryToken } from "@/lib/utils/delivery-token"
import type { OrderStatus, PaymentStatus } from "../types"

export interface DeliveryOrderPreview {
  orderId: string
  orderNumber: string
  customerName: string
  customerPhone: string
  city: string
  area: string | null
  streetAddress: string
  totalAmount: number
  currencyCode: string
  paymentStatus: PaymentStatus
  status: OrderStatus
  itemsCount: number
}

export async function getDeliveryOrderByToken(
  token: string
): Promise<ApiResult<DeliveryOrderPreview>> {
  const denied = await requirePermission([
    PERMISSIONS.UPDATE_ORDER,
    PERMISSIONS.MANAGE_ORDERS,
  ])
  if (denied) return denied

  const { valid, orderId } = verifyDeliveryToken(token)
  if (!valid || !orderId) {
    return { success: false, error: "INVALID_DELIVERY_TOKEN" }
  }

  const supabase = await createClient()

  const { data: order, error } = await supabase
    .from("orders")
    .select(
      "id, order_number, customer_name, customer_phone, city, area, street_address, total_amount, currency_code, payment_status, status, order_items(quantity)"
    )
    .eq("id", orderId)
    .single()

  if (error || !order) {
    console.error("[getDeliveryOrderByToken] Order lookup failed", {
      code: error?.code,
      message: error?.message,
    })
    return { success: false, error: "ORDER_NOT_FOUND" }
  }

  const itemsCount = Array.isArray(order.order_items)
    ? order.order_items.reduce((sum, item) => sum + (item.quantity ?? 0), 0)
    : 0

  return {
    success: true,
    data: {
      orderId: order.id,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      city: order.city,
      area: order.area,
      streetAddress: order.street_address,
      totalAmount: order.total_amount,
      currencyCode: order.currency_code,
      paymentStatus: order.payment_status as PaymentStatus,
      status: order.status as OrderStatus,
      itemsCount,
    },
  }
}