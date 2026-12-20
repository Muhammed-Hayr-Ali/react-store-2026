"use server"

/**
 * @file lib/actions/orders/queries/get-order-receipt-url.ts
 * @role Generates a short-lived signed URL for viewing private Sham Cash payment receipts in the admin dashboard.
 */

import { z } from "zod"
import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { OrderActionResult } from "../types"

const SIGNED_URL_EXPIRES_IN_SECONDS = 60 * 15

const receiptPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(512)
  .refine(
    (path) =>
      !path.startsWith("/") &&
      !path.includes("\\") &&
      !path.split("/").includes("..") &&
      !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(path),
    "INVALID_PARAMETERS"
  )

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

    const parsed = receiptPathSchema.safeParse(receiptPath)
    if (!parsed.success) {
      return { success: false, error: "INVALID_PARAMETERS" }
    }

    const supabase = await createServerClient()
    const { data, error } = await supabase.storage
      .from("order-receipts")
      .createSignedUrl(parsed.data, SIGNED_URL_EXPIRES_IN_SECONDS)

    if (error || !data?.signedUrl) {
      console.error("[getOrderReceiptSignedUrl] Failed to sign receipt URL", {
        receiptPath: parsed.data,
        message: error?.message,
      })
      return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
    }

    return { success: true, data: data.signedUrl }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}