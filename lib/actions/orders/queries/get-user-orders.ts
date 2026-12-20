"use server"

/**
 * @file lib/actions/orders/queries/get-user-orders.ts
 * @role Fetches all orders with their line items for the currently authenticated user.
 */

import { createClient } from "@/lib/database/supabase/server"
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type OrderActionResult,
  type OrderItemRow,
  type OrderRow,
  type OrderStatus,
  type OrderWithItems,
  type PaymentMethod,
  type PaymentStatus,
} from "../types"

type OrderQueryRow = Omit<
  OrderRow,
  "status" | "payment_status" | "payment_method"
> & {
  status: string
  payment_status: string
  payment_method: string
  items: OrderItemRow[] | null
}

function normalizeOrderStatus(value: string): OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value)
    ? (value as OrderStatus)
    : "pending"
}

function normalizePaymentStatus(value: string): PaymentStatus {
  return (PAYMENT_STATUSES as readonly string[]).includes(value)
    ? (value as PaymentStatus)
    : "pending"
}

function normalizePaymentMethod(value: string): PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(value)
    ? (value as PaymentMethod)
    : "sham_cash"
}

export async function getUserOrders(): Promise<
  OrderActionResult<OrderWithItems[]>
> {
  try {
    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data, error } = await supabase
      .from("orders")
      .select(
        `
        *,
        items:order_items (
          id,
          order_id,
          product_id,
          variant_id,
          product_name,
          variant_name,
          sku,
          image_url,
          quantity,
          unit_price,
          line_total,
          created_at
        )
      `
      )
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .order("created_at", { referencedTable: "order_items", ascending: true })
      .returns<OrderQueryRow[]>()

    if (error) {
      console.error("[getUserOrders] Query failed", {
        userId: user.id,
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const orders: OrderWithItems[] = (data ?? []).map((row) => {
      const { items, status, payment_status, payment_method, ...orderFields } =
        row

      return {
        ...orderFields,
        status: normalizeOrderStatus(status),
        payment_status: normalizePaymentStatus(payment_status),
        payment_method: normalizePaymentMethod(payment_method),
        items: items ?? [],
      }
    })

    return { success: true, data: orders }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}