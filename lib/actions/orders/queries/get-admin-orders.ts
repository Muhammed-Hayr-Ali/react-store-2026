"use server"

/**
 * @file lib/actions/orders/queries/get-admin-orders.ts
 * @role Fetches all store orders with their items for the admin dashboard.
 */

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type {
  OrderActionResult,
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "../types"

interface AdminOrderQueryRow extends OrderRow {
  order_items: OrderItemRow[]
}

export async function getAdminOrders(): Promise<
  OrderActionResult<OrderWithItems[]>
> {
  try {
    const denied = await requirePermission([
      PERMISSIONS.VIEW_ORDERS_DASHBOARD,
      PERMISSIONS.READ_ORDERS,
      PERMISSIONS.MANAGE_ORDERS,
    ])
    if (denied) return denied

    const supabase = await createServerClient()
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .returns<AdminOrderQueryRow[]>()

    if (error) {
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const orders: OrderWithItems[] = (data ?? []).map((row) => {
      const { order_items, ...orderFields } = row
      return {
        ...orderFields,
        items: order_items ?? [],
      }
    })

    return { success: true, data: orders }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}