"use server"

/**
 * @file lib/actions/orders/queries/get-orders-summary.ts
 * @role Retrieves aggregate counts by status for the admin orders dashboard summary.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<OrdersSummary>>
 */

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import { ORDER_STATUSES, type OrderStatus } from "../types"

export interface OrdersSummary {
  total: number
  pending: number
  active: number
  delivered: number
  cancelled: number
}

const ACTIVE_ORDER_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "confirmed",
  "processing",
  "shipped",
])

function isOrderStatus(value: string): value is OrderStatus {
  return (ORDER_STATUSES as readonly string[]).includes(value)
}

export async function getOrdersSummary(): Promise<ApiResult<OrdersSummary>> {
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
      .select("status")
      .returns<Array<{ status: string }>>()

    if (error) {
      console.error("[get-orders-summary] database query failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const rows = data ?? []
    let pending = 0
    let active = 0
    let delivered = 0
    let cancelled = 0

    for (const row of rows) {
      if (!isOrderStatus(row.status)) continue
      if (row.status === "pending") pending += 1
      else if (ACTIVE_ORDER_STATUSES.has(row.status)) active += 1
      else if (row.status === "delivered") delivered += 1
      else if (row.status === "cancelled") cancelled += 1
    }

    return {
      success: true,
      data: {
        total: rows.length,
        pending,
        active,
        delivered,
        cancelled,
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}