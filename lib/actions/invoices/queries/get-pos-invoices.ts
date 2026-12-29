// المسار: lib/actions/invoices/queries/get-pos-invoices.ts
"use server"

import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ActionResult } from "@/lib/actions/pos-credits"
import { posInvoicesFilterSchema } from "../schemas"
import type {
  PosInvoiceListItem,
  PosInvoicesFilterInput,
  PosInvoicesListPayload,
  PosPaymentMethod,
  PosProfileSummary,
  PosSaleItemRow,
  PosSaleRow,
  PosSaleStatus,
} from "../types"

type PosSaleItemSummaryRow = Pick<PosSaleItemRow, "sale_id" | "quantity">

function formatProfileName(profile?: PosProfileSummary | null): string {
  if (!profile) return ""
  return [profile.first_name, profile.last_name]
    .filter(Boolean)
    .join(" ")
    .trim()
}

function escapePostgrestFilterValue(value: string): string {
  return value.replace(/[%_,().\\]/g, "")
}

export async function getPosInvoices(
  filter: PosInvoicesFilterInput = {}
): Promise<ActionResult<PosInvoicesListPayload>> {
  try {
    const canView = await hasPermission([
      PERMISSIONS.VIEW_INVOICES_DASHBOARD,
      PERMISSIONS.READ_INVOICES,
      PERMISSIONS.MANAGE_INVOICES,
    ])
    if (!canView) {
      return { success: false, error: "FORBIDDEN" }
    }

    const parsed = posInvoicesFilterSchema.safeParse(filter)
    if (!parsed.success) {
      return { success: false, error: "INVALID_POS_INVOICES_FILTER" }
    }

    const {
      search,
      status,
      paymentMethod,
      customerProfileId,
      cashierUserId,
      fromDate,
      toDate,
      limit,
      offset,
    } = parsed.data

    const supabase = await createClient()

    let query = supabase
      .from("pos_sales")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false })

    if (status && status !== "all") {
      query = query.eq("status", status)
    }

    if (paymentMethod && paymentMethod !== "all") {
      query = query.eq("payment_method", paymentMethod)
    }

    if (customerProfileId) {
      query = query.eq("customer_profile_id", customerProfileId)
    }

    if (cashierUserId) {
      query = query.eq("cashier_user_id", cashierUserId)
    }

    if (fromDate) {
      query = query.gte("created_at", fromDate)
    }

    if (toDate) {
      query = query.lte("created_at", toDate)
    }

    if (search) {
      const escaped = escapePostgrestFilterValue(search)
      if (escaped) {
        query = query.or(
          `sale_number.ilike.%${escaped}%,notes.ilike.%${escaped}%`
        )
      }
    }

    query = query.range(offset, offset + limit - 1)

    const { data: salesData, error: salesError, count } = await query
    if (salesError) {
      console.error("[getPosInvoices] Failed:", salesError)
      return { success: false, error: "FETCH_POS_INVOICES_FAILED" }
    }

    const rows = (salesData ?? []) as PosSaleRow[]
    if (rows.length === 0) {
      return { success: true, data: { items: [], total: count ?? 0 } }
    }

    const saleIds = rows.map((r) => r.id)
    const profileIds = Array.from(
      new Set(
        rows
          .flatMap((r) => [r.customer_profile_id, r.cashier_user_id])
          .filter((id): id is string => Boolean(id))
      )
    )

    const [{ data: profilesData }, { data: saleItemsData }] = await Promise.all([
      profileIds.length > 0
        ? supabase
            .from("profiles")
            .select("id, first_name, last_name, phone, email, avatar")
            .in("id", profileIds)
        : Promise.resolve({ data: [] as PosProfileSummary[] }),
      supabase
        .from("pos_sale_items")
        .select("sale_id, quantity")
        .in("sale_id", saleIds),
    ])

    const profiles = (profilesData ?? []) as PosProfileSummary[]
    const saleItems = (saleItemsData ?? []) as PosSaleItemSummaryRow[]

    const profileMap = new Map<string, PosProfileSummary>(
      profiles.map((p) => [p.id, p])
    )

    const statsBySale = new Map<
      string,
      { itemsCount: number; itemsQuantity: number }
    >()
    for (const item of saleItems) {
      const current = statsBySale.get(item.sale_id) ?? {
        itemsCount: 0,
        itemsQuantity: 0,
      }
      current.itemsCount += 1
      current.itemsQuantity += Number(item.quantity ?? 0)
      statsBySale.set(item.sale_id, current)
    }

    const items: PosInvoiceListItem[] = rows.map((sale) => {
      const customer = sale.customer_profile_id
        ? (profileMap.get(sale.customer_profile_id) ?? null)
        : null
      const cashier = profileMap.get(sale.cashier_user_id) ?? null
      const stats = statsBySale.get(sale.id) ?? {
        itemsCount: 0,
        itemsQuantity: 0,
      }

      return {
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
        itemsCount: stats.itemsCount,
        itemsQuantity: stats.itemsQuantity,
      }
    })

    return {
      success: true,
      data: { items, total: count ?? items.length },
    }
  } catch (err) {
    console.error("[getPosInvoices] Unexpected:", err)
    return { success: false, error: "FETCH_POS_INVOICES_FAILED" }
  }
}