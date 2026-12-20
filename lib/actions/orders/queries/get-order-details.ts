"use server"

/**
 * @file lib/actions/orders/queries/get-order-details.ts
 * @role Fetches a single order with its line items for the authenticated owner.
 */

import { createClient } from "@/lib/database/supabase/server"
import { getOrderDetailsSchema } from "../schemas"
import type {
  OrderActionResult,
  OrderItemRow,
  OrderRow,
  OrderWithItems,
} from "../types"

type OrderQueryRow = OrderRow & {
  items: OrderItemRow[] | null
}

export async function getOrderDetails(
  orderId: string
): Promise<OrderActionResult<OrderWithItems>> {
  try {
    const parsed = getOrderDetailsSchema.safeParse({ order_id: orderId })
    if (!parsed.success) {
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
      .eq("id", parsed.data.order_id)
      .eq("user_id", user.id)
      .order("created_at", { referencedTable: "order_items", ascending: true })
      .maybeSingle<OrderQueryRow>()

    if (error) {
      console.error("[getOrderDetails] Query failed", {
        orderId: parsed.data.order_id,
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
    }

    if (!data) {
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    return {
      success: true,
      data: {
        ...data,
        items: data.items ?? [],
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}