// المسار: lib/actions/invoices/queries/get-invoice-by-id.ts

"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { invoiceIdSchema } from "../invoice-schemas"
import type {
  InvoiceCustomerSummary,
  InvoiceDetails,
  OrderPaymentMethod,
  OrderPaymentStatus,
  OrderStatus,
} from "../order-invoices-types"
import { OrderActionResult } from "../types"

export async function getOrderInvoiceById(
  orderId: string
): Promise<OrderActionResult<InvoiceDetails>> {
  try {
    const canRead = await hasPermission(PERMISSIONS.VIEW_INVOICES_DASHBOARD)
    if (!canRead) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const parsedId = invoiceIdSchema.safeParse(orderId)
    if (!parsedId.success) {
      return {
        success: false,
        error: "INVALID_ORDER_ID",
      }
    }

    const supabase = await createClient()

    const { data: order, error: orderError } = await supabase
      .from("orders")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle()

    if (orderError) {
      console.error("[getInvoiceById] Failed to fetch order:", orderError)
      return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
    }

    if (!order) {
      return { success: false, error: "ORDER_NOT_FOUND" }
    }

    const [
      { data: profile, error: profileError },
      { data: itemsRows, error: itemsError },
    ] = await Promise.all([
      supabase
        .from("profiles")
        .select("id, first_name, last_name, phone, email, avatar")
        .eq("id", order.user_id)
        .maybeSingle(),
      supabase
        .from("order_items")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at", { ascending: true }),
    ])

    if (profileError || itemsError) {
      console.error("[getInvoiceById] Related fetch error:", {
        profileError,
        itemsError,
      })
      return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
    }

    const items = (itemsRows ?? []).map((item) => ({
      id: item.id,
      productId: item.product_id,
      variantId: item.variant_id,
      productName: item.product_name,
      variantName: item.variant_name,
      sku: item.sku,
      imageUrl: item.image_url,
      quantity: Number(item.quantity),
      unitPrice: Number(item.unit_price),
      unitCost: Number(item.unit_cost),
      lineTotal: Number(item.line_total),
      lineProfit: Number(
        item.line_profit ??
          Number(item.line_total) -
            Number(item.unit_cost) * Number(item.quantity)
      ),
      sourceCurrency: (item.source_currency === "USD" ? "USD" : "SYP") as
        "SYP" | "USD",
      sourceUnitPrice:
        item.source_unit_price !== null ? Number(item.source_unit_price) : null,
      exchangeRateUsed:
        item.exchange_rate_used !== null
          ? Number(item.exchange_rate_used)
          : null,
    }))

    const customerProfile: InvoiceCustomerSummary | null = profile ?? null

    return {
      success: true,
      data: {
        id: order.id,
        orderNumber: order.order_number,
        userId: order.user_id,
        customerName: order.customer_name,
        customerPhone: order.customer_phone,
        customerProfile,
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
        updatedAt: order.updated_at,
        addressId: order.address_id,
        country: order.country,
        city: order.city,
        area: order.area,
        streetAddress: order.street_address,
        buildingDetails: order.building_details,
        deliveryNotes: order.delivery_notes,
        itemsCount: items.reduce((sum, item) => sum + item.quantity, 0),
        items,
      },
    }
  } catch (err) {
    console.error("[getInvoiceById] Unexpected error:", err)
    return { success: false, error: "FETCH_ORDER_DETAILS_FAILED" }
  }
}
