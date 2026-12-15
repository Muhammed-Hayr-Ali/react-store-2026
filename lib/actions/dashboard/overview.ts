"use server"

/**
 * @file lib/actions/dashboard/overview.ts
 * @description Server-side data aggregator for User & Admin dashboard overview statistics.
 */

import { createClient } from "@/lib/database/supabase/server"
import type {
  ActiveExchangeRate,
  AdminOverviewStats,
  AdminRecentOrder,
  DailySalesPoint,
  DashboardOverviewData,
  LowStockProduct,
  UserOverviewStats,
  UserRecentOrder,
} from "./types"

const STORE_TIME_ZONE = "Asia/Damascus"

const USER_RECENT_ORDER_COLUMNS =
  "id, order_number, status, payment_status, total_amount, currency_code, created_at" as const

const ADMIN_RECENT_ORDER_COLUMNS =
  "id, order_number, customer_name, city, status, payment_status, total_amount, currency_code, created_at" as const

const LOW_STOCK_PRODUCT_COLUMNS =
  "id, name, stock_quantity, low_stock_threshold" as const

const EXCHANGE_RATE_COLUMNS =
  "currency_code, store_rate, raw_sell, updated_at" as const

function getStoreDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function formatStoreDateLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SY" : "en-US", {
    timeZone: STORE_TIME_ZONE,
    month: "short",
    day: "numeric",
  }).format(date)
}

function buildLast30DaysSales(
  rows: Array<{
    total_amount: number | string | null
    currency_code: string | null
    created_at: string
  }>,
  locale: string
): {
  points: DailySalesPoint[]
  totalUsd: number
  totalSyp: number
} {
  const now = new Date()
  const bucketMap = new Map<
    string,
    { label: string; usd: number; syp: number }
  >()
  const orderedKeys: string[] = []

  for (let i = 29; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
    const key = getStoreDateKey(d)
    if (!bucketMap.has(key)) {
      bucketMap.set(key, {
        label: formatStoreDateLabel(d, locale),
        usd: 0,
        syp: 0,
      })
      orderedKeys.push(key)
    }
  }

  for (const row of rows) {
    const dayKey = getStoreDateKey(new Date(row.created_at))
    const entry = bucketMap.get(dayKey)
    if (!entry) continue

    const amount = Number(row.total_amount || 0)
    const code = (row.currency_code || "SYP").toUpperCase()

    if (code === "USD") {
      entry.usd += amount
    } else {
      entry.syp += amount
    }
  }

  let totalUsd = 0
  let totalSyp = 0

  const points: DailySalesPoint[] = orderedKeys.map((key) => {
    const { label, usd, syp } = bucketMap.get(key) ?? {
      label: key,
      usd: 0,
      syp: 0,
    }
    totalUsd += usd
    totalSyp += syp

    return { date: key, label, usd, syp }
  })

  return { points, totalUsd, totalSyp }
}

export async function getDashboardOverviewData(
  locale = "ar"
): Promise<DashboardOverviewData> {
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

  // هامش 31 يوماً يضمن شمول كامل بداية اليوم الأول بتوقيت المتجر
  const thirtyOneDaysAgoIso = new Date(
    Date.now() - 31 * 24 * 60 * 60 * 1000
  ).toISOString()

  const [
    sales30dRes,
    pendingOrdersRes,
    activeStoreOrdersRes,
    pendingReviewsRes,
    productsStockRes,
    recentStoreOrdersRes,
    exchangeRatesRes,
  ] = await Promise.all([
    supabase
      .from("orders")
      .select("total_amount, currency_code, created_at")
      .eq("payment_status", "paid")
      .neq("status", "cancelled")
      .gte("created_at", thirtyOneDaysAgoIso),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending"),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .in("status", ["confirmed", "processing", "shipped"]),
    supabase
      .from("product_reviews")
      .select("id", { count: "exact", head: true })
      .eq("is_approved", false),
    supabase
      .from("products")
      .select(LOW_STOCK_PRODUCT_COLUMNS)
      .eq("is_active", true)
      .eq("track_inventory", true)
      .order("stock_quantity", { ascending: true })
      .limit(20)
      .returns<LowStockProduct[]>(),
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

  const { points, totalUsd, totalSyp } = buildLast30DaysSales(
    sales30dRes.data ?? [],
    locale
  )

  const lowStockItems = (productsStockRes.data ?? [])
    .filter((p) => p.stock_quantity <= p.low_stock_threshold)
    .slice(0, 5)

  const adminStats: AdminOverviewStats = {
    salesLast30Days: points,
    totalSales30DaysUsd: totalUsd,
    totalSales30DaysSyp: totalSyp,
    pendingVerificationCount: pendingOrdersRes.count ?? 0,
    activeOrdersCount: activeStoreOrdersRes.count ?? 0,
    pendingReviewsCount: pendingReviewsRes.count ?? 0,
    lowStockItems,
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