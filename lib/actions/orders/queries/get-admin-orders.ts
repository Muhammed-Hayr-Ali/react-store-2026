"use server"

/**
 * @file lib/actions/orders/queries/get-admin-orders.ts
 * @role Fetches all store orders with their items, customer avatar, and viewport detection for the admin orders page.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<AdminOrdersPageData>>
 */

import { headers } from "next/headers"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import {
  ORDER_STATUSES,
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  type OrderItemRow,
  type OrderRow,
  type OrderStatus,
  type OrderWithItems,
  type PaymentMethod,
  type PaymentStatus,
} from "../types"

interface OrderProfileSummary {
  avatar: string | null
}

interface AdminOrderQueryRow
  extends Omit<OrderRow, "status" | "payment_status" | "payment_method"> {
  status: string
  payment_status: string
  payment_method: string
  order_items: OrderItemRow[]
  profiles?: OrderProfileSummary | OrderProfileSummary[] | null
}

export interface AdminOrdersPageData {
  orders: OrderWithItems[]
  isMobile: boolean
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

function extractCustomerAvatar(
  profiles: AdminOrderQueryRow["profiles"]
): string | null {
  if (!profiles) return null
  if (Array.isArray(profiles)) {
    return profiles[0]?.avatar ?? null
  }
  return profiles.avatar ?? null
}

export async function getAdminOrders(): Promise<
  ApiResult<AdminOrdersPageData>
> {
  try {
    const denied = await requirePermission([
      PERMISSIONS.VIEW_ORDERS_DASHBOARD,
      PERMISSIONS.READ_ORDERS,
      PERMISSIONS.MANAGE_ORDERS,
    ])
    if (denied) {
      return {
        success: false,
        error: "error" in denied ? denied.error : "FORBIDDEN",
      }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*), profiles!orders_user_id_fkey(avatar)")
      .order("created_at", { ascending: false })
      .returns<AdminOrderQueryRow[]>()

    if (error) {
      console.error("[getAdminOrders] Query failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const orders: OrderWithItems[] = (data ?? []).map((row) => {
      const {
        order_items,
        profiles,
        status,
        payment_status,
        payment_method,
        ...orderFields
      } = row

      return {
        ...orderFields,
        status: normalizeOrderStatus(status),
        payment_status: normalizePaymentStatus(payment_status),
        payment_method: normalizePaymentMethod(payment_method),
        items: order_items ?? [],
        customer_avatar: extractCustomerAvatar(profiles),
      }
    })

    const headersList = await headers()
    const chMobile = headersList.get("sec-ch-ua-mobile")
    const userAgent = headersList.get("user-agent") || ""
    const isMobile =
      chMobile === "?1" ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
        userAgent
      )

    return {
      success: true,
      data: {
        orders,
        isMobile,
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}