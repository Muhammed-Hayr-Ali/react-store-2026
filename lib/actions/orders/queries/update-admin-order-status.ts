"use server"

/**
 * @file lib/actions/orders/mutations/update-admin-order-status.ts
 * @role Updates order status and payment status from the admin dashboard, restoring stock if cancelled.
 */

import { revalidatePath } from "next/cache"
import { z } from "zod"
import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import {
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderActionResult,
  type OrderItemRow,
  type OrderRow,
} from "../types"

const updateAdminOrderSchema = z.object({
  order_id: z.string().uuid("INVALID_ORDER_ID"),
  status: z.enum(ORDER_STATUSES),
  payment_status: z.enum(PAYMENT_STATUSES),
})

export type UpdateAdminOrderInput = z.input<typeof updateAdminOrderSchema>

export async function updateAdminOrderStatus(
  rawInput: UpdateAdminOrderInput
): Promise<OrderActionResult<OrderRow>> {
  try {
    const denied = await requirePermission(PERMISSIONS.MANAGE_ORDERS)
    if (denied) return denied

    const parsed = updateAdminOrderSchema.safeParse(rawInput)
    if (!parsed.success) {
      return {
        success: false,
        error: "VALIDATION_ERROR",
        fieldErrors: parsed.error.flatten().fieldErrors,
      }
    }

    const supabase = await createServerClient()
    const { order_id, status, payment_status } = parsed.data

    const { data: existingOrder, error: fetchError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", order_id)
      .maybeSingle<OrderRow>()

    if (fetchError || !existingOrder) {
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    const { data: updatedOrder, error: updateError } = await supabase
      .from("orders")
      .update({
        status,
        payment_status,
      })
      .eq("id", order_id)
      .select("*")
      .single<OrderRow>()

    if (updateError || !updatedOrder) {
      return { success: false, error: "UPDATE_ORDER_FAILED" }
    }

    // إرجاع المخزون إذا انتقل الطلب من حالة غير ملغاة إلى ملغي
    if (existingOrder.status !== "cancelled" && status === "cancelled") {
      const { data: items } = await supabase
        .from("order_items")
        .select("*")
        .eq("order_id", order_id)
        .returns<OrderItemRow[]>()

      for (const item of items ?? []) {
        if (item.variant_id) {
          const { data: variant } = await supabase
            .from("product_variants")
            .select("stock_quantity, track_inventory")
            .eq("id", item.variant_id)
            .maybeSingle<{ stock_quantity: number; track_inventory: boolean }>()

          if (variant?.track_inventory) {
            await supabase
              .from("product_variants")
              .update({
                stock_quantity: variant.stock_quantity + item.quantity,
              })
              .eq("id", item.variant_id)
          }
        } else if (item.product_id) {
          const { data: product } = await supabase
            .from("products")
            .select("stock_quantity, track_inventory")
            .eq("id", item.product_id)
            .maybeSingle<{ stock_quantity: number; track_inventory: boolean }>()

          if (product?.track_inventory) {
            await supabase
              .from("products")
              .update({
                stock_quantity: product.stock_quantity + item.quantity,
              })
              .eq("id", item.product_id)
          }
        }
      }
    }

    revalidatePath("/dashboard/orders")
    revalidatePath("/account/orders")

    return { success: true, data: updatedOrder }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}