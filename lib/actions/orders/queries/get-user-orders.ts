"use server"

/**
 * @file lib/actions/orders/queries/get-user-orders.ts
 * @role Fetches all orders with their line items for the currently authenticated user.
 */

import { createClient } from "@/lib/database/supabase/server"
import type {
  OrderActionResult,
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "../types"

type OrderQueryRow = OrderRow & {
  items: OrderItemRow[] | null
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
      .returns<OrderQueryRow[]>()

    if (error) {
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const orders: OrderWithItems[] = (data ?? []).map((row) => ({
      ...row,
      items: row.items ?? [],
    }))

    return { success: true, data: orders }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}