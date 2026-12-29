/**
 * @file lib/actions/pos/ledger-types.ts
 * @role عقود وأنواع قراءة ذمم الزبائن، الفواتير الآجلة، والملخص اليومي للصندوق.
 * @inputs None (types only).
 * @outputs PosCustomerSaleItemSummary, PosCustomerSaleSummary, PosCreditLedgerEntry, PosCustomerLedgerPayload, GetPosCustomerLedgerResult, PosDailySummaryPayload, GetPosDailySummaryResult
 */
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { PosPaymentMethod, PosSaleStatus } from "./sales-types"

export interface PosCustomerSaleItemSummary {
  id: string
  productId: string | null
  variantId: string | null
  quantity: number
  returnedQuantity: number
  unitPrice: number
  sourceCurrency: string
  sourceUnitPrice: number
}

export interface PosCustomerSaleSummary {
  id: string
  saleNumber: string
  createdAt: string
  paymentMethod: PosPaymentMethod
  status: PosSaleStatus
  subtotalAmount: number
  discountAmount: number
  totalAmount: number
  paidAmount: number
  creditAmount: number
  exchangeRateUsed: number | null
  notes: string | null
  items: PosCustomerSaleItemSummary[]
}

export interface PosCreditLedgerEntry {
  id: string
  createdAt: string
  direction: "debit" | "credit"
  entryType: "sale_credit" | "payment" | "return_credit" | "adjustment"
  amount: number
  balanceAfter: number
  paymentMethod: string | null
  referenceNote: string | null
  saleId: string | null
}

export interface PosCustomerLedgerPayload {
  profileId: string
  creditLimit: number
  isCreditBlocked: boolean
  currentBalance: number
  sales: PosCustomerSaleSummary[]
  entries: PosCreditLedgerEntry[]
}

export type GetPosCustomerLedgerResult =
  | Extract<ApiResult<PosCustomerLedgerPayload>, { success: true }>
  | { success: false; error: ActionErrorKey }

export interface PosDailySummaryPayload {
  date: string
  salesCount: number
  grossSalesAmount: number
  discountAmount: number
  netSalesAmount: number
  cashSalesCollected: number
  creditSalesCreated: number
  creditPaymentsCollected: number
  returnsTotalAmount: number
  cashRefundsIssued: number
  creditReductionsFromReturns: number
  netCashDrawerMovement: number
}

export type GetPosDailySummaryResult =
  | Extract<ApiResult<PosDailySummaryPayload>, { success: true }>
  | { success: false; error: ActionErrorKey }