/**
 * @file lib/actions/dashboard/types.ts
 * @description Type definitions for dashboard overview statistics derived from generated Supabase database types.
 */

import type { Tables } from "@/lib/database/supabase/database.types"

export type OrderRow = Tables<"orders">
export type ProductRow = Tables<"products">
export type ExchangeRateRow = Tables<"exchange_rates">

export type UserRecentOrder = Pick<
  OrderRow,
  | "id"
  | "order_number"
  | "status"
  | "payment_status"
  | "total_amount"
  | "currency_code"
  | "created_at"
>

export type AdminRecentOrder = Pick<
  OrderRow,
  | "id"
  | "order_number"
  | "customer_name"
  | "city"
  | "status"
  | "payment_status"
  | "total_amount"
  | "currency_code"
  | "created_at"
>

export type LowStockProduct = Pick<
  ProductRow,
  "id" | "name" | "stock_quantity" | "low_stock_threshold"
>

export type ActiveExchangeRate = Pick<
  ExchangeRateRow,
  "currency_code" | "store_rate" | "raw_sell" | "updated_at"
>

export interface DailySalesPoint {
  date: string
  label: string
  usd: number
  syp: number
}

export interface UserOverviewStats {
  totalOrders: number
  activeDeliveries: number
  savedAddresses: number
  wishlistCount: number
  recentOrders: UserRecentOrder[]
}

export interface AdminOverviewStats {
  salesLast30Days: DailySalesPoint[]
  totalSales30DaysUsd: number
  totalSales30DaysSyp: number
  pendingVerificationCount: number
  activeOrdersCount: number
  pendingReviewsCount: number
  lowStockItems: LowStockProduct[]
  recentStoreOrders: AdminRecentOrder[]
  latestExchangeRates: ActiveExchangeRate[]
}

export interface DashboardOverviewData {
  userId: string | null
  isAdmin: boolean
  userStats: UserOverviewStats
  adminStats: AdminOverviewStats | null
}