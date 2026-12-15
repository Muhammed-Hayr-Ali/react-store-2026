"use server"

import { createClient } from "@/lib/database/supabase/server"
/**
 * @file lib/actions/dashboard/overview.ts
 * @description Server-side data aggregator for User & Admin dashboard overview statistics.
 */

import type {
  ActiveExchangeRate,
  AdminOverviewStats,
  AdminRecentOrder,
  DashboardOverviewData,
  LowStockProduct,
  UserOverviewStats,
  UserRecentOrder,
} from "./types"

const USER_RECENT_ORDER_COLUMNS =
  "id, order_number, status, payment_status, total_amount, currency_code, created_at" as const

const ADMIN_RECENT_ORDER_COLUMNS =
  "id, order_number, customer_name, city, status, payment_status, total_amount, currency_code, created_at" as const

const LOW_STOCK_PRODUCT_COLUMNS =
  "id, name, stock_quantity, low_stock_threshold" as const

const EXCHANGE_RATE_COLUMNS =
  "currency_code, store_rate, raw_sell, updated_at" as const

export async function getDashboardOverviewData(): Promise<DashboardOverviewData> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return {
      userId: null,
      isAdmin: false,
      userStats: {
        totalOrders: 0,
        activeDeliveries: 0,
        savedAddresses: 0,
        wishlistCount: 0,
        recentOrders: [],
      },
      adminStats: null,
    }
  }

  const { data: adminCheck } = await supabase.rpc("is_admin")
  const isAdmin = Boolean(adminCheck)

  const [
    userOrdersRes,
    activeDeliveriesRes,
    addressesRes,
    wishlistRes,
    recentUserOrdersRes,
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .in("status", ["pending", "confirmed", "processing", "shipped"]),
    supabase
      .from("addresses")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("wishlists")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id),
    supabase
      .from("orders")
      .select(USER_RECENT_ORDER_COLUMNS)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5)
      .returns<UserRecentOrder[]>(),
  ])

  const userStats: UserOverviewStats = {
    totalOrders: userOrdersRes.count ?? 0,
    activeDeliveries: activeDeliveriesRes.count ?? 0,
    savedAddresses: addressesRes.count ?? 0,
    wishlistCount: wishlistRes.count ?? 0,
    recentOrders: recentUserOrdersRes.data ?? [],
  }

  if (!isAdmin) {
    return {
      userId: user.id,
      isAdmin: false,
      userStats,
      adminStats: null,
    }
  }

  const [
    paidOrdersRes,
    allStoreOrdersRes,
    pendingOrdersRes,
    activeStoreOrdersRes,
    customersRes,
    productsStockRes,
    pendingReviewsRes,
    recentStoreOrdersRes,
    exchangeRatesRes,
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("total_amount, currency_code")
      .eq("payment_status", "paid")
      .neq("status", "cancelled"),
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["confirmed", "processing", "shipped"]),
    supabase
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("status", "active"),
    supabase
      .from("products")
      .select(LOW_STOCK_PRODUCT_COLUMNS)
      .eq("is_active", true)
      .eq("track_inventory", true)
      .order("stock_quantity", { ascending: true })
      .limit(20)
      .returns<LowStockProduct[]>(),
    supabase
      .from("product_reviews")
      .select("id", { count: "exact", head: true })
      .eq("is_approved", false),
    supabase
      .from("orders")
      .select(ADMIN_RECENT_ORDER_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(6)
      .returns<AdminRecentOrder[]>(),
    supabase
      .from("exchange_rates")
      .select(EXCHANGE_RATE_COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(4)
      .returns<ActiveExchangeRate[]>(),
  ])

  const revenueByCurrency: Record<string, number> = {}
  for (const row of paidOrdersRes.data ?? []) {
    const code = row.currency_code || "SYP"
    revenueByCurrency[code] =
      (revenueByCurrency[code] ?? 0) + Number(row.total_amount || 0)
  }

  const lowStockItems = (productsStockRes.data ?? [])
    .filter((p) => p.stock_quantity <= p.low_stock_threshold)
    .slice(0, 5)

  const adminStats: AdminOverviewStats = {
    revenueByCurrency,
    totalOrders: allStoreOrdersRes.count ?? 0,
    pendingVerificationCount: pendingOrdersRes.count ?? 0,
    activeOrdersCount: activeStoreOrdersRes.count ?? 0,
    activeCustomers: customersRes.count ?? 0,
    lowStockItems,
    pendingReviewsCount: pendingReviewsRes.count ?? 0,
    recentStoreOrders: recentStoreOrdersRes.data ?? [],
    latestExchangeRates: exchangeRatesRes.data ?? [],
  }

  return {
    userId: user.id,
    isAdmin: true,
    userStats,
    adminStats,
  }
}