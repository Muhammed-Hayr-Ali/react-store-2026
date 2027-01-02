/**
 * @file lib/actions/dashboard/types.ts
 * @description Type definitions for dashboard overview statistics derived from generated Supabase database types.
 */

import type { Tables } from "@/lib/database/supabase/database.types"

export type OrderRow = Tables<"orders">
export type ProductRow = Tables<"products">
export type ExchangeRateRow = Tables<"exchange_rates">

export type AdminRecentOrder = Pick<
  OrderRow,
  | "id"
  | "order_number"
  | "user_id"
  | "customer_name"
  | "city"
  | "status"
  | "payment_status"
  | "total_amount"
  | "created_at"
> & {
  customer_full_name: string
  customer_avatar: string | null
}

export type PendingReceiptOrder = Pick<
  OrderRow,
  | "id"
  | "order_number"
  | "customer_name"
  | "payment_method"
  | "payment_reference"
  | "payment_receipt_url"
  | "total_amount"
  | "created_at"
>

export type LowStockProduct = Pick<
  ProductRow,
  "id" | "name" | "stock_quantity" | "low_stock_threshold"
>

export type ExpiringProduct = Pick<
  ProductRow,
  "id" | "name" | "expiration_date" | "stock_quantity"
> & {
  days_remaining: number
}

export interface TopSellingProduct {
  key: string
  product_id: string | null
  name: string
  quantity: number
  revenue_syp: number
  profit_syp: number
}

export type ActiveExchangeRate = Pick<
  ExchangeRateRow,
  "currency_code" | "store_rate" | "raw_sell" | "updated_at"
>

export type ExchangeRateHistoryRow = Pick<
  ExchangeRateRow,
  | "id"
  | "currency_code"
  | "city"
  | "unit"
  | "raw_buy"
  | "raw_sell"
  | "store_rate"
  | "fetched_at"
  | "updated_at"
>

export interface DailyExchangeRatePoint {
  date: string
  label: string
  storeRate: number
  rawSell: number
  rawBuy: number
}

export interface DailySalesPoint {
  date: string
  label: string
  usd: number
  syp: number
  storeSyp?: number
  posSyp?: number
}

export interface MonthlyMetricComparison {
  currentUsd: number
  currentSyp: number
  previousUsd: number
  previousSyp: number
  changePercent: number | null
}

export interface MonthlyCountComparison {
  currentCount: number
  previousCount: number
  changePercent: number | null
}

export interface SupportTicketsOverviewStats {
  total: number
  open: number
  answered: number
  closed: number
}

export interface PosOverviewStats {
  todaySalesCount: number
  todayNetSalesSyp: number
  todayCashCollectedSyp: number
  todayCreditCreatedSyp: number
  todayCashRefundsSyp: number
  totalOutstandingCreditSyp: number
  blockedCreditProfilesCount: number
  isTodayShiftClosed: boolean
  lastShiftDate: string | null
  lastShiftCashDifferenceSyp: number | null
}

export interface AdminOverviewStats {
  totalOrdersCount: number
  ordersMonthly: MonthlyCountComparison
  pendingVerificationCount: number
  activeOrdersCount: number
  cancelledOrdersCount: number
  salesMonthly: MonthlyMetricComparison
  combinedSalesMonthly: MonthlyMetricComparison
  grossProfitMonthly: MonthlyMetricComparison
  cancelledMonthly: MonthlyMetricComparison

  todayCombinedSalesSyp: number
  totalCombinedSales30DaysSyp: number
  totalStoreSales30DaysSyp: number
  totalPosSales30DaysSyp: number
  totalGrossProfit30DaysSyp: number

  supportTickets: SupportTicketsOverviewStats
  pos: PosOverviewStats

  salesLast30Days: DailySalesPoint[]
  totalSales30DaysUsd: number
  totalSales30DaysSyp: number

  exchangeRateHistory30Days: DailyExchangeRatePoint[]
  latestStoreRate: number | null
  latestRawSell: number | null
  latestRawBuy: number | null
  pendingReviewsCount: number
  pendingReceiptsCount: number
  pendingReceiptOrders: PendingReceiptOrder[]
  topSellingItems: TopSellingProduct[]
  expiringSoonItems: ExpiringProduct[]
  lowStockItems: LowStockProduct[]
  recentStoreOrders: AdminRecentOrder[]
  latestExchangeRates: ActiveExchangeRate[]
  totalUsersCount: number
  avgOrderValueUsd: number
  avgOrderValueSyp: number
  paidOrdersRatioPercent: number
}

export interface DashboardOverviewData {
  userId: string | null
  isAdmin: boolean
  adminStats: AdminOverviewStats | null
}
