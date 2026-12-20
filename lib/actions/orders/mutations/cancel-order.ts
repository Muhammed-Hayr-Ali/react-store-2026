"use server"

/**
 * @file lib/actions/orders/mutations/cancel-order.ts
 * @role Allows the authenticated owner to cancel a pending order.
 */

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"

import { cancelOrderSchema, type CancelOrderInput } from "../schemas"
import type { OrderActionResult, OrderRow, OrderUpdate } from "../types"

export async function cancelOrder(
  rawInput: CancelOrderInput
): Promise<OrderActionResult<{ id: string }>> {
  try {
    const parsed = cancelOrderSchema.safeParse(rawInput)
    if (!parsed.success) {
      return { success: false, error: "INVALID_ORDER_ID" }
    }

    const orderId = parsed.data.order_id

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const { data: existing, error: fetchError } = await supabase
      .from("orders")
      .select("id, status")
      .eq("id", orderId)
      .eq("user_id", user.id)
      .maybeSingle<Pick<OrderRow, "id" | "status">>()

    if (fetchError) {
      return { success: false, error: "CANCEL_ORDER_FAILED" }
    }

    if (!existing) {
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    if (existing.status !== "pending") {
      return { success: false, error: "ORDER_CANNOT_BE_CANCELLED" }
    }

    const cancelPayload: OrderUpdate = { status: "cancelled" }

    const { data: updated, error: updateError } = await supabase
      .from("orders")
      .update(cancelPayload)
      .eq("id", existing.id)
      .eq("user_id", user.id)
      .eq("status", "pending")
      .select("id")
      .maybeSingle<{ id: string }>()

    if (updateError) {
      return { success: false, error: "CANCEL_ORDER_FAILED" }
    }

    if (!updated) {
      return { success: false, error: "ORDER_CANNOT_BE_CANCELLED" }
    }

    revalidatePath("/account/orders")
    revalidatePath(`/account/orders/${existing.id}`)

    return { success: true, data: { id: existing.id } }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}