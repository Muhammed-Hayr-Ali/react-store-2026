/**
 * @file lib/actions/orders/queries/get-delivery-order-by-backup-code.ts
 * @role Resolves a 6-digit backup delivery code against active shipped orders and returns its handover preview and signed token.
 * @inputs backupCode: string
 * @outputs Promise<ApiResult<DeliveryOrderPreview & { token: string }>>
 */
"use server"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"
import { createDeliveryProofPayload } from "@/lib/utils/delivery-token"
import type { DeliveryOrderPreview } from "./get-delivery-order-by-token"
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type PaymentStatus,
} from "../types"

interface ShippedOrderBackupRow {
  id: string
  order_number: string
  customer_name: string
  customer_phone: string
  city: string
  area: string | null
  street_address: string
  total_amount: number
  payment_status: string
  status: string
  order_items: Array<{ quantity: number | null }> | null
}

function normalizeOrderStatus(value: string): OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value)
    ? (value as OrderStatus)
    : "shipped"
}

function normalizePaymentStatus(value: string): PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value)
    ? (value as PaymentStatus)
    : "pending"
}

export async function getDeliveryOrderByBackupCode(
  backupCode: string
): Promise<ApiResult<DeliveryOrderPreview & { token: string }>> {
  try {
    const denied = await requirePermission([
      PERMISSIONS.UPDATE_ORDER,
      PERMISSIONS.MANAGE_ORDERS,
    ])
    if (denied) return denied

    const normalizedCode = backupCode.trim()
    if (!/^\d{6}$/.test(normalizedCode)) {
      return { success: false, error: "INVALID_BACKUP_CODE" }
    }

    const supabase = await createClient()

    const { data: orders, error } = await supabase
      .from("orders")
      .select(
        "id, order_number, customer_name, customer_phone, city, area, street_address, total_amount, payment_status, status, order_items(quantity)"
      )
      .eq("status", "shipped")
      .returns<ShippedOrderBackupRow[]>()

    if (error) {
      console.error("[getDeliveryOrderByBackupCode] Order lookup failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "DATABASE_ERROR" }
    }

    const matched = (orders ?? []).find(
      (order) =>
        createDeliveryProofPayload(order.id).backupCode === normalizedCode
    )

    if (!matched) {
      return { success: false, error: "INVALID_BACKUP_CODE" }
    }

    const { token } = createDeliveryProofPayload(matched.id)
    const itemsCount = Array.isArray(matched.order_items)
      ? matched.order_items.reduce(
          (sum, item) => sum + (Number(item.quantity) || 0),
          0
        )
      : 0

    return {
      success: true,
      data: {
        token,
        orderId: matched.id,
        orderNumber: matched.order_number,
        customerName: matched.customer_name,
        customerPhone: matched.customer_phone,
        city: matched.city,
        area: matched.area,
        streetAddress: matched.street_address,
        totalAmount: matched.total_amount,
        currencyCode: "SYP",
        paymentStatus: normalizePaymentStatus(matched.payment_status),
        status: normalizeOrderStatus(matched.status),
        itemsCount,
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}