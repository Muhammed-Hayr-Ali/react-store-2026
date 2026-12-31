"use server"

import { hasPermission } from "@/lib/actions/role/permission-checker"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { getSettings } from "@/lib/actions/settings/queries/getSettings"
import { createServerClient } from "@/lib/database/supabase/server"
import type {
  GetPosCustomerLedgerResult,
  GetPosDailySummaryResult,
  PosCreditLedgerEntry,
  PosCustomerSaleSummary,
} from "../ledger-types"

const FALLBACK_DEFAULT_DEBT_LIMIT = 1000

function resolveDefaultDebtLimit(
  settings: Awaited<ReturnType<typeof getSettings>>
): number {
  const raw =
    settings.defaultMaxDebtLimit ?? settings["credit.default_max_debt_limit"]
  const parsed = typeof raw === "number" ? raw : Number(raw)
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed
  }
  return FALLBACK_DEFAULT_DEBT_LIMIT
}

export async function getPosCustomerLedger(
  profileId: string
): Promise<GetPosCustomerLedgerResult> {
  try {
    const trimmedId = profileId?.trim()
    if (!trimmedId) {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const supabase = await createServerClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "UNAUTHORIZED" }
    }

    const isOwner = user.id === trimmedId
    if (!isOwner) {
      const canViewLedger = await hasPermission([
        PERMISSIONS.READ_POS_CREDITS,
        PERMISSIONS.MANAGE_POS_CREDITS,
        PERMISSIONS.MANAGE_POS,
      ])
      if (!canViewLedger) {
        return { success: false, error: "PERMISSION_DENIED" }
      }
    }

    const [
      { data: creditProfile },
      { data: salesRows, error: salesError },
      { data: ledgerRows, error: ledgerError },
      settingsRes,
    ] = await Promise.all([
      supabase
        .from("pos_customer_credit_profiles")
        .select("profile_id, credit_limit, is_credit_blocked")
        .eq("profile_id", trimmedId)
        .maybeSingle(),
      supabase
        .from("pos_sales")
        .select(
          "id, sale_number, created_at, payment_method, status, subtotal_amount, discount_amount, total_amount, paid_amount, credit_amount, exchange_rate_used, notes, pos_sale_items(id, product_id, variant_id, quantity, returned_quantity, unit_price, source_currency, source_unit_price)"
        )
        .eq("customer_profile_id", trimmedId)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("pos_credit_ledger")
        .select(
          "id, created_at, direction, entry_type, amount, payment_method, reference_note, sale_id"
        )
        .eq("profile_id", trimmedId)
        .order("created_at", { ascending: false })
        .limit(100),
      getSettings().catch(() => null),
    ])

    if (salesError || ledgerError) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    const defaultCreditLimit = settingsRes
      ? resolveDefaultDebtLimit(settingsRes)
      : FALLBACK_DEFAULT_DEBT_LIMIT

    const hasCustomLimit =
      creditProfile?.credit_limit !== null &&
      creditProfile?.credit_limit !== undefined
    const parsedCustomLimit = hasCustomLimit
      ? Number(creditProfile.credit_limit)
      : NaN
    const creditLimit =
      hasCustomLimit && Number.isFinite(parsedCustomLimit)
        ? Math.max(0, parsedCustomLimit)
        : defaultCreditLimit

    const sales: PosCustomerSaleSummary[] = (salesRows ?? []).map((s) => ({
      id: s.id,
      saleNumber: s.sale_number,
      createdAt: s.created_at,
      paymentMethod: s.payment_method as PosCustomerSaleSummary["paymentMethod"],
      status: s.status as PosCustomerSaleSummary["status"],
      subtotalAmount: Number(s.subtotal_amount ?? 0),
      discountAmount: Number(s.discount_amount ?? 0),
      totalAmount: Number(s.total_amount ?? 0),
      paidAmount: Number(s.paid_amount ?? 0),
      creditAmount: Number(s.credit_amount ?? 0),
      exchangeRateUsed:
        s.exchange_rate_used === null ? null : Number(s.exchange_rate_used),
      notes: s.notes,
      items: Array.isArray(s.pos_sale_items)
        ? s.pos_sale_items.map((item) => ({
            id: item.id,
            productId: item.product_id ?? null,
            variantId: item.variant_id ?? null,
            quantity: Number(item.quantity ?? 0),
            returnedQuantity: Number(item.returned_quantity ?? 0),
            unitPrice: Number(item.unit_price ?? 0),
            sourceCurrency: item.source_currency,
            sourceUnitPrice: Number(item.source_unit_price ?? 0),
          }))
        : [],
    }))

    const rawEntries = ledgerRows ?? []
    const chronological = [...rawEntries].reverse()
    let runningBalance = 0

    const balanceById = new Map<string, number>()
    for (const row of chronological) {
      const amount = Number(row.amount ?? 0)
      runningBalance =
        row.direction === "debit"
          ? runningBalance + amount
          : Math.max(0, runningBalance - amount)
      balanceById.set(row.id, runningBalance)
    }

    const entries: PosCreditLedgerEntry[] = rawEntries.map((row) => ({
      id: row.id,
      createdAt: row.created_at,
      direction: row.direction as PosCreditLedgerEntry["direction"],
      entryType: row.entry_type as PosCreditLedgerEntry["entryType"],
      amount: Number(row.amount ?? 0),
      balanceAfter: balanceById.get(row.id) ?? 0,
      paymentMethod: row.payment_method,
      referenceNote: row.reference_note,
      saleId: row.sale_id,
    }))

    return {
      success: true,
      data: {
        profileId: trimmedId,
        creditLimit,
        isCreditBlocked: Boolean(creditProfile?.is_credit_blocked),
        currentBalance: Math.max(0, runningBalance),
        sales,
        entries,
      },
    }
  } catch {
    return { success: false, error: "DATABASE_ERROR" }
  }
}

export async function getPosDailySummary(
  dateIso?: string
): Promise<GetPosDailySummaryResult> {
  try {
    const canViewSummary = await hasPermission([
      PERMISSIONS.READ_POS_SALES,
      PERMISSIONS.MANAGE_POS,
    ])
    if (!canViewSummary) {
      return { success: false, error: "PERMISSION_DENIED" }
    }

    const day = dateIso?.trim() || new Date().toISOString().slice(0, 10)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const startIso = `${day}T00:00:00.000Z`
    const endIso = `${day}T23:59:59.999Z`

    const supabase = await createServerClient()

    const [
      { data: salesRows, error: salesError },
      { data: paymentsRows, error: paymentsError },
      { data: returnsRows, error: returnsError },
    ] = await Promise.all([
      supabase
        .from("pos_sales")
        .select(
          "subtotal_amount, discount_amount, total_amount, paid_amount, credit_amount, status"
        )
        .gte("created_at", startIso)
        .lte("created_at", endIso)
        .neq("status", "voided"),
      supabase
        .from("pos_credit_ledger")
        .select("amount")
        .eq("entry_type", "payment_credit")
        .gte("created_at", startIso)
        .lte("created_at", endIso),
      supabase
        .from("pos_sale_returns")
        .select(
          "refund_amount, cash_refund_amount, credit_reduction_amount"
        )
        .gte("created_at", startIso)
        .lte("created_at", endIso),
    ])

    if (salesError || paymentsError || returnsError) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    let grossSalesAmount = 0
    let discountAmount = 0
    let netSalesAmount = 0
    let cashSalesCollected = 0
    let creditSalesCreated = 0

    for (const row of salesRows ?? []) {
      grossSalesAmount += Number(row.subtotal_amount ?? 0)
      discountAmount += Number(row.discount_amount ?? 0)
      netSalesAmount += Number(row.total_amount ?? 0)
      cashSalesCollected += Number(row.paid_amount ?? 0)
      creditSalesCreated += Number(row.credit_amount ?? 0)
    }

    const creditPaymentsCollected = (paymentsRows ?? []).reduce(
      (sum, row) => sum + Number(row.amount ?? 0),
      0
    )

    let returnsTotalAmount = 0
    let cashRefundsIssued = 0
    let creditReductionsFromReturns = 0

    for (const row of returnsRows ?? []) {
      returnsTotalAmount += Number(row.refund_amount ?? 0)
      cashRefundsIssued += Number(row.cash_refund_amount ?? 0)
      creditReductionsFromReturns += Number(row.credit_reduction_amount ?? 0)
    }

    const netCashDrawerMovement =
      cashSalesCollected + creditPaymentsCollected - cashRefundsIssued

    return {
      success: true,
      data: {
        date: day,
        salesCount: (salesRows ?? []).length,
        grossSalesAmount,
        discountAmount,
        netSalesAmount,
        cashSalesCollected,
        creditSalesCreated,
        creditPaymentsCollected,
        returnsTotalAmount,
        cashRefundsIssued,
        creditReductionsFromReturns,
        netCashDrawerMovement,
      },
    }
  } catch {
    return { success: false, error: "DATABASE_ERROR" }
  }
}