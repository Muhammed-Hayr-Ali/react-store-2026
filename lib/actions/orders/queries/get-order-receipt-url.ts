"use server"

/**
 * @file lib/actions/orders/queries/get-order-receipt-url.ts
 * @role Generates a short-lived signed URL for viewing private Sham Cash payment receipts in the admin dashboard.
 */

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { OrderActionResult } from "../types"

export async function getOrderReceiptSignedUrl(
  receiptPath: string
): Promise<OrderActionResult<string>> {
  try {
    const denied = await requirePermission([
      PERMISSIONS.VIEW_ORDERS_DASHBOARD,
      PERMISSIONS.READ_ORDERS,
      PERMISSIONS.MANAGE_ORDERS,
    ])
    if (denied) return denied

    if (!receiptPath.trim()) {
      return { success: false, error: "INVALID_PARAMETERS" }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase.storage
      .from("order-receipts")
      .createSignedUrl(receiptPath, 60 * 15)

    if (error || !data?.signedUrl) {
      return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
    }

    return { success: true, data: data.signedUrl }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}