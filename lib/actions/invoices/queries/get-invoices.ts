// المسار: lib/actions/invoices/queries/get-invoices.ts

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult } from "@/lib/actions/pos-credits"
import { invoicesFilterSchema } from "../schemas"
import type {
  InvoiceCustomerSummary,
  InvoiceListItem,
  InvoicesFilterInput,
  InvoicesListPayload,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
} from "../types"

export async function getInvoices(
  rawFilter: InvoicesFilterInput = {}
): Promise<ActionResult<InvoicesListPayload>> {
  try {
    const canRead = await hasPermission(PERMISSIONS.VIEW_INVOICES_DASHBOARD)
    if (!canRead) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const parsed = invoicesFilterSchema.safeParse(rawFilter)
    if (!parsed.success) {
      return {
        success: false,
        error: "INVALID_INPUT",
      }
    }

    const {
      search,
      status,
      paymentStatus,
      paymentMethod,
      userId,
      fromDate,
      toDate,
      limit,
      offset,
    } = parsed.data

    const supabase = await createClient()

    let query = supabase
      .from("orders")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })

    if (status !== "all") {
      query = query.eq("status", status)
    }

    if (paymentStatus !== "all") {
      query = query.eq("payment_status", paymentStatus)
    }

    if (paymentMethod !== "all") {
      query = query.eq("payment_method", paymentMethod)
    }

    if (userId) {
      query = query.eq("user_id", userId)
    }

    if (fromDate) {
      query = query.gte("created_at", fromDate)
    }

    if (toDate) {
      query = query.lte("created_at", toDate)
    }

    if (search) {
      const escaped = search.replace(/[%_,]/g, "")
      if (escaped) {
        query = query.or(
          `order_number.ilike.%${escaped}%,customer_name.ilike.%${escaped}%,customer_phone.ilike.%${escaped}%`
        )
      }
    }

    query = query.range(offset, offset + limit - 1)

    const { data: orders, error: ordersError, count } = await query

    if (ordersError) {
      console.error("[getInvoices] Failed to fetch orders:", ordersError)
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const rows = orders ?? []
    if (rows.length === 0) {
      return {
        success: true,
        data: { items: [], total: count ?? 0 },
      }
    }

    const orderIds = rows.map((o) => o.id)
    const userIds = Array.from(
      new Set(rows.map((o) => o.user_id).filter(Boolean))
    )

    const [
      { data: profiles, error: profilesError },
      { data: orderItems, error: itemsError },
    ] = await Promise.all([
      userIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, first_name, last_name, phone, email, avatar")
            .in("id", userIds)
        : Promise.resolve({
            data: [] as InvoiceCustomerSummary[],
            error: null,
          }),
      supabase
        .from("order_items")
        .select("order_id, quantity")
        .in("order_id", orderIds),
    ])

    if (profilesError || itemsError) {
      console.error("[getInvoices] Related fetch error:", {
        profilesError,
        itemsError,
      })
      return { success: false, error: "FETCH_ORDERS_FAILED" }
    }

    const profileMap = new Map<string, InvoiceCustomerSummary>(
      (profiles ?? []).map((p) => [p.id, p])
    )

    const quantityByOrder = new Map<string, number>()
    for (const item of orderItems ?? []) {
      quantityByOrder.set(
        item.order_id,
        (quantityByOrder.get(item.order_id) ?? 0) + Number(item.quantity ?? 0)
      )
    }

    const items: InvoiceListItem[] = rows.map((order) => ({
      id: order.id,
      orderNumber: order.order_number,
      userId: order.user_id,
      customerName: order.customer_name,
      customerPhone: order.customer_phone,
      customerProfile: profileMap.get(order.user_id) ?? null,
      status: order.status as OrderStatus,
      paymentStatus: order.payment_status as OrderPaymentStatus,
      paymentMethod: order.payment_method as OrderPaymentMethod,
      subtotalAmount: Number(order.subtotal_amount),
      deliveryFee: Number(order.delivery_fee),
      discountAmount: Number(order.discount_amount),
      totalAmount: Number(order.total_amount),
      exchangeRateUsed:
        order.exchange_rate_used !== null
          ? Number(order.exchange_rate_used)
          : null,
      paymentReference: order.payment_reference,
      paymentReceiptUrl: order.payment_receipt_url,
      createdAt: order.created_at,
      itemsCount: quantityByOrder.get(order.id) ?? 0,
    }))

    return {
      success: true,
      data: {
        items,
        total: count ?? items.length,
      },
    }
  } catch (err) {
    console.error("[getInvoices] Unexpected error:", err)
    return { success: false, error: "FETCH_ORDERS_FAILED" }
  }
}
