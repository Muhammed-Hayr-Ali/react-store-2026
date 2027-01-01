"use server"

/**
 * @file lib/actions/dashboard/overview.ts
 * @description Server-side data aggregator for Admin dashboard overview statistics.
 */

import { createClient } from "@/lib/database/supabase/server"
import type {
  ActiveExchangeRate,
  AdminOverviewStats,
  AdminRecentOrder,
  DailyExchangeRatePoint,
  DailySalesPoint,
  DashboardOverviewData,
  ExchangeRateHistoryRow,
  LowStockProduct,
  MonthlyCountComparison,
  MonthlyMetricComparison,
  OrderRow,
  PosOverviewStats,
} from "./types"

const STORE_TIME_ZONE = "Asia/Damascus"

const ADMIN_RECENT_ORDER_COLUMNS =
  "id, order_number, user_id, customer_name, city, status, payment_status, total_amount, created_at, profiles!orders_user_id_fkey(first_name, last_name, avatar)" as const

const LOW_STOCK_PRODUCT_COLUMNS =
  "id, name, stock_quantity, low_stock_threshold" as const

const EXCHANGE_RATE_COLUMNS =
  "currency_code, store_rate, raw_sell, updated_at, source_updated_at" as const

const EXCHANGE_RATE_HISTORY_COLUMNS =
  "id, currency_code, city, unit, raw_buy, raw_sell, store_rate, fetched_at, updated_at" as const

type AdminRecentOrderQueryRow = Pick<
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
  profiles: {
    first_name: string | null
    last_name: string | null
    avatar: string | null
  } | null
}

function getStoreDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: STORE_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

function getStoreMonthKey(date: Date): string {
  return getStoreDateKey(date).slice(0, 7)
}

function getPreviousMonthKey(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split("-")
  let year = Number(yStr)
  let month = Number(mStr) - 1
  if (month < 1) {
    month = 12
    year -= 1
  }
  return `${year}-${String(month).padStart(2, "0")}`
}

function formatStoreDateLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-SY" : "en-US", {
    timeZone: STORE_TIME_ZONE,
    month: "short",
    day: "numeric",
  }).format(date)
}

function computeChangePercent(
  currentTotal: number,
  previousTotal: number
): number | null {
  if (previousTotal <= 0) {
    return currentTotal > 0 ? 100 : null
  }
  return Number(
    (((currentTotal - previousTotal) / previousTotal) * 100).toFixed(1)
  )
}

function buildMonthlyCountComparison(
  rows: Array<{ created_at: string }>,
  now: Date
): MonthlyCountComparison {
  const currentMonthKey = getStoreMonthKey(now)
  const previousMonthKey = getPreviousMonthKey(currentMonthKey)

  let currentCount = 0
  let previousCount = 0

  for (const row of rows) {
    const d = new Date(row.created_at)
    if (Number.isNaN(d.getTime())) continue
    const monthKey = getStoreMonthKey(d)

    if (monthKey === currentMonthKey) {
      currentCount += 1
    } else if (monthKey === previousMonthKey) {
      previousCount += 1
    }
  }

  return {
    currentCount,
    previousCount,
    changePercent: computeChangePercent(currentCount, previousCount),
  }
}

function buildMonthlyComparison(
  rows: Array<{
    total_amount: number | string | null
    created_at: string
  }>,
  now: Date
): MonthlyMetricComparison {
  const currentMonthKey = getStoreMonthKey(now)
  const previousMonthKey = getPreviousMonthKey(currentMonthKey)

  const currentUsd = 0
  let currentSyp = 0
  const previousUsd = 0
  let previousSyp = 0

  for (const row of rows) {
    const d = new Date(row.created_at)
    if (Number.isNaN(d.getTime())) continue
    const monthKey = getStoreMonthKey(d)
    const amount = Number(row.total_amount || 0)

    if (monthKey === currentMonthKey) {
      currentSyp += amount
    } else if (monthKey === previousMonthKey) {
      previousSyp += amount
    }
  }

  return {
    currentUsd,
    currentSyp,
    previousUsd,
    previousSyp,
    changePercent: computeChangePercent(currentSyp, previousSyp),
  }
}

function buildLast30DaysSales(
  rows: Array<{
    total_amount: number | string | null
    created_at: string
  }>,
  locale: string,
  now: Date
): {
  points: DailySalesPoint[]
  totalUsd: number
  totalSyp: number
} {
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
    entry.syp += amount
  }

  const totalUsd = 0
  let totalSyp = 0

  const points: DailySalesPoint[] = orderedKeys.map((key) => {
    const { label, usd, syp } = bucketMap.get(key) ?? {
      label: key,
      usd: 0,
      syp: 0,
    }
    totalSyp += syp

    return { date: key, label, usd, syp }
  })

  return { points, totalUsd, totalSyp }
}

function buildLast30DaysExchangeRates(
  rows: ExchangeRateHistoryRow[],
  locale: string
): {
  points: DailyExchangeRatePoint[]
  latestStoreRate: number | null
  latestRawSell: number | null
  latestRawBuy: number | null
} {
  const latestRow = rows.length > 0 ? rows[rows.length - 1] : null

  const byDayMap = new Map<
    string,
    {
      label: string
      storeRate: number
      rawSell: number
      rawBuy: number
    }
  >()

  for (const row of rows) {
    const timestamp = row.updated_at || row.fetched_at
    const dateObj = new Date(timestamp)
    if (Number.isNaN(dateObj.getTime())) continue

    const dayKey = getStoreDateKey(dateObj)
    const rawSell = Number(row.raw_sell ?? 0)
    const rawBuy = Number(row.raw_buy ?? 0)
    const computedStoreRate =
      row.store_rate != null
        ? Number(row.store_rate)
        : Math.ceil(rawSell || rawBuy)

    byDayMap.set(dayKey, {
      label: formatStoreDateLabel(dateObj, locale),
      storeRate: computedStoreRate,
      rawSell,
      rawBuy,
    })
  }

  const points: DailyExchangeRatePoint[] = Array.from(byDayMap.entries()).map(
    ([date, val]) => ({
      date,
      label: val.label,
      storeRate: val.storeRate,
      rawSell: val.rawSell,
      rawBuy: val.rawBuy,
    })
  )

  const latestStoreRate = latestRow
    ? latestRow.store_rate != null
      ? Number(latestRow.store_rate)
      : Math.ceil(Number(latestRow.raw_sell || latestRow.raw_buy || 0))
    : null

  const latestRawSell = latestRow ? Number(latestRow.raw_sell ?? 0) : null
  const latestRawBuy = latestRow ? Number(latestRow.raw_buy ?? 0) : null

  return { points, latestStoreRate, latestRawSell, latestRawBuy }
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
      adminStats: null,
    }
  }

  const { data: adminCheck } = await supabase.rpc("is_admin")
  const isAdmin = Boolean(adminCheck)

  if (!isAdmin) {
    return {
      userId: user.id,
      isAdmin: false,
      adminStats: null,
    }
  }

  const now = new Date()
  const todayStoreKey = getStoreDateKey(now)
  const lookbackStartIso = new Date(
    now.getTime() - 70 * 24 * 60 * 60 * 1000
  ).toISOString()
  const thirtyOneDaysAgoIso = new Date(
    now.getTime() - 31 * 24 * 60 * 60 * 1000
  ).toISOString()
  const twoDaysAgoIso = new Date(
    now.getTime() - 2 * 24 * 60 * 60 * 1000
  ).toISOString()

  const [
    allOrdersCountRes,
    ordersWindowRes,
    paidOrdersWindowRes,
    cancelledOrdersWindowRes,
    cancelledOrdersCountRes,
    allWindowOrdersCountRes,
    pendingOrdersRes,
    activeStoreOrdersRes,
    pendingReviewsRes,
    usersCountRes,
    supportTicketsRes,
    productsStockRes,
    recentStoreOrdersRes,
    exchangeRatesRes,
    exchangeRateHistoryRes,
    posSalesRecentRes,
    posReturnsRecentRes,
    posCreditLedgerRes,
    posBlockedCreditRes,
    posLatestShiftRes,
  ] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("created_at")
      .gte("created_at", lookbackStartIso),
    supabase
      .from("orders")
      .select("total_amount, created_at")
      .eq("payment_status", "paid")
      .neq("status", "cancelled")
      .gte("created_at", lookbackStartIso),
    supabase
      .from("orders")
      .select("total_amount, created_at")
      .eq("status", "cancelled")
      .gte("created_at", lookbackStartIso),
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "cancelled"),
    supabase
      .from("orders")
      .select("id, payment_status", { count: "exact" })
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
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase.from("support_tickets").select("status"),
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
      .returns<AdminRecentOrderQueryRow[]>(),
    supabase
      .from("exchange_rates")
      .select(EXCHANGE_RATE_COLUMNS)
      .order("updated_at", { ascending: false })
      .limit(4)
      .returns<ActiveExchangeRate[]>(),
    supabase
      .from("exchange_rates")
      .select(EXCHANGE_RATE_HISTORY_COLUMNS)
      .eq("currency_code", "USD")
      .eq("city", "damascus")
      .eq("unit", "new")
      .gte("fetched_at", thirtyOneDaysAgoIso)
      .order("updated_at", { ascending: true })
      .order("fetched_at", { ascending: true })
      .returns<ExchangeRateHistoryRow[]>(),
    supabase
      .from("pos_sales")
      .select(
        "total_amount, paid_amount, credit_amount, refunded_amount, status, created_at"
      )
      .neq("status", "voided")
      .gte("created_at", twoDaysAgoIso),
    supabase
      .from("pos_sale_returns")
      .select("cash_refund_amount, refund_amount, created_at")
      .gte("created_at", twoDaysAgoIso),
    supabase.from("pos_credit_ledger").select("direction, amount"),
    supabase
      .from("pos_customer_credit_profiles")
      .select("profile_id", { count: "exact", head: true })
      .eq("is_credit_blocked", true),
    supabase
      .from("pos_shift_closes")
      .select("shift_date, cash_difference")
      .order("shift_date", { ascending: false })
      .limit(1),
  ])

  let todaySalesCount = 0
  let todayGrossSalesSyp = 0
  let todayCashCollectedSyp = 0
  let todayCreditCreatedSyp = 0

  for (const row of posSalesRecentRes.data ?? []) {
    const d = new Date(row.created_at)
    if (Number.isNaN(d.getTime()) || getStoreDateKey(d) !== todayStoreKey) {
      continue
    }
    todaySalesCount += 1
    todayGrossSalesSyp += Number(row.total_amount ?? 0)
    todayCashCollectedSyp += Number(row.paid_amount ?? 0)
    todayCreditCreatedSyp += Number(row.credit_amount ?? 0)
  }

  let todayCashRefundsSyp = 0
  let todayTotalRefundsSyp = 0
  for (const ret of posReturnsRecentRes.data ?? []) {
    const d = new Date(ret.created_at)
    if (Number.isNaN(d.getTime()) || getStoreDateKey(d) !== todayStoreKey) {
      continue
    }
    todayCashRefundsSyp += Number(ret.cash_refund_amount ?? 0)
    todayTotalRefundsSyp += Number(ret.refund_amount ?? 0)
  }

  let totalDebit = 0
  let totalCredit = 0
  for (const entry of posCreditLedgerRes.data ?? []) {
    const amount = Number(entry.amount ?? 0)
    if (entry.direction === "debit") totalDebit += amount
    else if (entry.direction === "credit") totalCredit += amount
  }
  const totalOutstandingCreditSyp = Math.max(0, totalDebit - totalCredit)

  const latestShift = posLatestShiftRes.data?.[0] ?? null
  const isTodayShiftClosed = latestShift?.shift_date === todayStoreKey

  const posStats: PosOverviewStats = {
    todaySalesCount,
    todayNetSalesSyp: Math.max(0, todayGrossSalesSyp - todayTotalRefundsSyp),
    todayCashCollectedSyp,
    todayCreditCreatedSyp,
    todayCashRefundsSyp,
    totalOutstandingCreditSyp,
    blockedCreditProfilesCount: posBlockedCreditRes.count ?? 0,
    isTodayShiftClosed,
    lastShiftDate: latestShift?.shift_date ?? null,
    lastShiftCashDifferenceSyp:
      latestShift?.cash_difference != null
        ? Number(latestShift.cash_difference)
        : null,
  }

  const ordersMonthly = buildMonthlyCountComparison(
    ordersWindowRes.data ?? [],
    now
  )
  const paidRows = paidOrdersWindowRes.data ?? []
  const salesMonthly = buildMonthlyComparison(paidRows, now)
  const cancelledMonthly = buildMonthlyComparison(
    cancelledOrdersWindowRes.data ?? [],
    now
  )

  const ticketRows = supportTicketsRes.data ?? []
  let openTickets = 0
  let answeredTickets = 0
  let closedTickets = 0
  for (const row of ticketRows) {
    if (row.status === "open") openTickets += 1
    else if (row.status === "answered") answeredTickets += 1
    else if (row.status === "closed") closedTickets += 1
  }

  const { points, totalUsd, totalSyp } = buildLast30DaysSales(
    paidRows,
    locale,
    now
  )

  const {
    points: exchangeRateHistory30Days,
    latestStoreRate,
    latestRawSell,
    latestRawBuy,
  } = buildLast30DaysExchangeRates(exchangeRateHistoryRes.data ?? [], locale)

  const lowStockItems = (productsStockRes.data ?? [])
    .filter((p) => p.stock_quantity <= p.low_stock_threshold)
    .slice(0, 5)

  const recentStoreOrders: AdminRecentOrder[] = (
    recentStoreOrdersRes.data ?? []
  ).map(({ profiles, ...order }) => {
    const profileFullName = [profiles?.first_name, profiles?.last_name]
      .filter((part): part is string => Boolean(part && part.trim()))
      .join(" ")
      .trim()

    return {
      ...order,
      customer_full_name: profileFullName || order.customer_name,
      customer_avatar: profiles?.avatar ?? null,
    }
  })

  const windowOrders = allWindowOrdersCountRes.data ?? []
  const paidCountInWindow = windowOrders.filter(
    (o) => o.payment_status === "paid"
  ).length
  const paidOrdersRatioPercent =
    windowOrders.length > 0
      ? Number(((paidCountInWindow / windowOrders.length) * 100).toFixed(1))
      : 0

  const sypOrdersInWindow = paidRows.filter(
    (r) => new Date(r.created_at) >= new Date(thirtyOneDaysAgoIso)
  )

  const avgOrderValueUsd = 0
  const avgOrderValueSyp =
    sypOrdersInWindow.length > 0 ? totalSyp / sypOrdersInWindow.length : 0

  const adminStats: AdminOverviewStats = {
    totalOrdersCount: allOrdersCountRes.count ?? 0,
    ordersMonthly,
    pendingVerificationCount: pendingOrdersRes.count ?? 0,
    activeOrdersCount: activeStoreOrdersRes.count ?? 0,
    cancelledOrdersCount: cancelledOrdersCountRes.count ?? 0,
    salesMonthly,
    cancelledMonthly,

    supportTickets: {
      total: ticketRows.length,
      open: openTickets,
      answered: answeredTickets,
      closed: closedTickets,
    },
    pos: posStats,

    salesLast30Days: points,
    totalSales30DaysUsd: totalUsd,
    totalSales30DaysSyp: totalSyp,

    exchangeRateHistory30Days,
    latestStoreRate,
    latestRawSell,
    latestRawBuy,
    pendingReviewsCount: pendingReviewsRes.count ?? 0,
    lowStockItems,
    recentStoreOrders,
    latestExchangeRates: exchangeRatesRes.data ?? [],
    totalUsersCount: usersCountRes.count ?? 0,
    avgOrderValueUsd,
    avgOrderValueSyp,
    paidOrdersRatioPercent,
  }

  return {
    userId: user.id,
    isAdmin: true,
    adminStats,
  }
}