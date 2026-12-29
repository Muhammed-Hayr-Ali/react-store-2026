// المسار: lib/actions/invoices/queries/get-pos-invoice-by-id.ts
"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult } from "@/lib/actions/pos-credits"
import { posSaleIdSchema } from "../schemas"
import type {
  PosInvoiceDetails,
  PosInvoiceItem,
  PosInvoiceReturn,
  PosPaymentMethod,
  PosProfileSummary,
  PosSaleItemRow,
  PosSaleReturnRow,
  PosSaleRow,
  PosSaleStatus,
} from "../types"

type PosSaleReturnSummaryRow = Pick<
  PosSaleReturnRow,
  | "id"
  | "return_number"
  | "refund_amount"
  | "credit_reduction_amount"
  | "cash_refund_amount"
  | "reason"
  | "created_at"
>

function formatProfileName(profile?: PosProfileSummary | null): string {
  if (!profile) return ""
  return [profile.first_name, profile.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()
}

export async function getPosInvoiceById(
  saleId: string
): Promise<ActionResult<PosInvoiceDetails>> {
  try {
    const canView = await hasPermission([
      PERMISSIONS.VIEW_INVOICES_DASHBOARD,
      PERMISSIONS.READ_INVOICES,
      PERMISSIONS.MANAGE_INVOICES,
    ])
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsedId = posSaleIdSchema.safeParse(saleId)
    if (!parsedId.success) {
      return { success: false, error: "INVALID_POS_SALE_ID" }
    }

    const supabase = await createClient()

    const { data: saleData, error: saleError } = await supabase
      .from("pos_sales")
      .select("*")
      .eq("id", parsedId.data)
      .maybeSingle()

    if (saleError) {
      console.error("[getPosInvoiceById] Failed:", saleError)
      return { success: false, error: "FETCH_POS_INVOICE_FAILED" }
    }

    const sale = saleData as PosSaleRow | null
    if (!sale) {
      return { success: false, error: "POS_SALE_NOT_FOUND" }
    }

    const profileIds = Array.from(
      new Set(
        [sale.customer_profile_id, sale.cashier_user_id].filter(
          (id): id is string => Boolean(id)
        )
      )
    )

    const [
      { data: profilesData },
      { data: itemsData },
      { data: returnsData },
    ] = await Promise.all([
      profileIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, first_name, last_name, phone, email, avatar")
            .in("id", profileIds)
        : Promise.resolve({ data: [] as PosProfileSummary[] }),
      supabase
        .from("pos_sale_items")
        .select("*")
        .eq("sale_id", sale.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("pos_sale_returns")
        .select(
          "id, return_number, refund_amount, credit_reduction_amount, cash_refund_amount, reason, created_at"
        )
        .eq("sale_id", sale.id)
        .order("created_at", { ascending: false }),
    ])

    const profiles = (profilesData ?? []) as PosProfileSummary[]
    const itemsRows = (itemsData ?? []) as PosSaleItemRow[]
    const returnsRows = (returnsData ?? []) as PosSaleReturnSummaryRow[]

    const profileMap = new Map<string, PosProfileSummary>(
      profiles.map((p) => [p.id, p])
    )
    const customer = sale.customer_profile_id
      ? (profileMap.get(sale.customer_profile_id) ?? null)
      : null
    const cashier = profileMap.get(sale.cashier_user_id) ?? null

    const items: PosInvoiceItem[] = itemsRows.map((item) => {
      const qty = Number(item.quantity)
      const unitCost = Number(item.unit_cost ?? 0)
      const lineTotal = Number(item.line_total)
      return {
        id: item.id,
        productId: item.product_id,
        variantId: item.variant_id,
        productName: item.product_name,
        variantName: item.variant_name,
        sku: item.sku,
        barcode: item.barcode,
        sourceCurrency: item.source_currency === "USD" ? "USD" : "SYP",
        sourceUnitPrice:
          item.source_unit_price !== null
            ? Number(item.source_unit_price)
            : null,
        exchangeRateUsed:
          item.exchange_rate_used !== null
            ? Number(item.exchange_rate_used)
            : null,
        quantity: qty,
        returnedQuantity: Number(item.returned_quantity ?? 0),
        unitPrice: Number(item.unit_price),
        unitCost,
        lineTotal,
        lineProfit: Number(item.line_profit ?? lineTotal - unitCost * qty),
        wasInactiveAtSale: Boolean(item.was_inactive_at_sale),
      }
    })

    const returns: PosInvoiceReturn[] = returnsRows.map((ret) => ({
      id: ret.id,
      returnNumber: ret.return_number,
      refundAmount: Number(ret.refund_amount),
      creditReductionAmount: Number(ret.credit_reduction_amount),
      cashRefundAmount: Number(ret.cash_refund_amount),
      reason: ret.reason,
      createdAt: ret.created_at,
    }))

    return {
      success: true,
      data: {
        id: sale.id,
        saleNumber: sale.sale_number,
        customerProfileId: sale.customer_profile_id,
        customerName: formatProfileName(customer) || "—",
        customerPhone: customer?.phone ?? null,
        customerAvatar: customer?.avatar ?? null,
        customerProfile: customer,
        cashierUserId: sale.cashier_user_id,
        cashierName: formatProfileName(cashier) || cashier?.email || "—",
        paymentMethod: sale.payment_method as PosPaymentMethod,
        status: sale.status as PosSaleStatus,
        subtotalAmount: Number(sale.subtotal_amount),
        discountAmount: Number(sale.discount_amount),
        totalAmount: Number(sale.total_amount),
        paidAmount: Number(sale.paid_amount),
        creditAmount: Number(sale.credit_amount),
        refundedAmount: Number(sale.refunded_amount),
        exchangeRateUsed:
          sale.exchange_rate_used !== null
            ? Number(sale.exchange_rate_used)
            : null,
        hasDraftItems: Boolean(sale.has_draft_items),
        notes: sale.notes,
        createdAt: sale.created_at,
        updatedAt: sale.updated_at,
        itemsCount: items.length,
        itemsQuantity: items.reduce((sum, i) => sum + i.quantity, 0),
        items,
        returns,
      },
    }
  } catch (err) {
    console.error("[getPosInvoiceById] Unexpected:", err)
    return { success: false, error: "FETCH_POS_INVOICE_FAILED" }
  }
}