"use server"

/**
 * @file lib/actions/orders/mutations/cancel-order.ts
 * @role Cancels an order atomically, restores tracked inventory once via Postgres RPC,
 *       and dispatches an admin notification without blocking cancellation.
 */

import { revalidatePath } from "next/cache"
import { createClient } from "@/lib/database/supabase/server"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"

import { cancelOrderSchema, type CancelOrderInput } from "../schemas"
import type { OrderActionResult, OrderRow } from "../types"
import type { ActionErrorKey } from "../../error-keys"

interface CancelOrderRpcRow {
  order_row: OrderRow
  stock_restored_now: boolean
}

function mapCancelRpcError(message: string): ActionErrorKey {
  if (message.includes("AUTH_REQUIRED")) return "AUTH_REQUIRED"
  if (message.includes("ORDER_NOT_FOUND")) return "ORDER_NOT_FOUND"
  if (message.includes("FORBIDDEN")) return "ORDER_CANCEL_FORBIDDEN"
  if (message.includes("ORDER_ALREADY_DELIVERED")) {
    return "ORDER_ALREADY_DELIVERED"
  }
  return "CANCEL_ORDER_FAILED"
}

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

    const { data, error: rpcError } = await supabase.rpc(
      "cancel_order_and_restore_stock" as never,
      { p_order_id: orderId } as never
    )

    if (rpcError) {
      return {
        success: false,
        error: mapCancelRpcError(rpcError.message),
      }
    }

    const rows = (
      Array.isArray(data) ? data : data ? [data] : []
    ) as unknown as CancelOrderRpcRow[]
    const resultRow = rows[0]

    if (!resultRow?.order_row?.id) {
      return { success: false, error: "CANCEL_ORDER_FAILED" }
    }

    const cancelledOrder = resultRow.order_row
    const cancelledId = cancelledOrder.id

    // إرسال تنبيه للإدارة دون تعطيل إلغاء الطلب عند فشل الإشعار
    try {
      const notifyResult = await notifyAdmins({
        type: "order_cancelled",
        titleKey: "ORDER_CANCELLED_TITLE",
        bodyKey: "ORDER_CANCELLED_BODY",
        metadata: {
          order_id: cancelledOrder.id,
          order_number: cancelledOrder.order_number,
          customer_name: cancelledOrder.customer_name,
          total_amount: cancelledOrder.total_amount,
          stock_restored: resultRow.stock_restored_now,
        },
        link: `/dashboard/orders`,
      })

      if (!notifyResult.success) {
        console.error("[cancelOrder] Admin notification failed", {
          orderId: cancelledId,
          error: notifyResult.error,
          fieldErrors: notifyResult.fieldErrors,
        })
      }
    } catch (notifyError) {
      console.error("[cancelOrder] Admin notification threw unexpectedly", {
        orderId: cancelledId,
        notifyError,
      })
    }

    revalidatePath("/account/orders")
    revalidatePath(`/account/orders/${cancelledId}`)
    revalidatePath("/dashboard/orders")

    if (resultRow.stock_restored_now) {
      revalidatePath("/dashboard/products")
      revalidatePath("/")
    }

    return { success: true, data: { id: cancelledId } }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}