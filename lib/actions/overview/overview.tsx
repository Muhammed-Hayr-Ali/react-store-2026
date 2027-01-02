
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
  ExpiringProduct,
  LowStockProduct,
  MonthlyCountComparison,
  MonthlyMetricComparison,
  OrderRow,
  PendingReceiptOrder,
  PosOverviewStats,
  TopSellingProduct,
} from "./types"

const STORE_TIME_ZONE = "Asia/Damascus"
const TOP_LIST_LIMIT = 5
const RECENT_ORDERS_LIMIT = 6
const EXPIRING_WINDOW_DAYS = 30

const ADMIN_RECENT_ORDER_COLUMNS =
  "id, order_number, user_id, customer_name, city, status, payment_status, total_amount, created_at, profiles!orders_user_id_fkey(first_name, last_name, avatar)" as const

const PENDING_RECEIPT_COLUMNS =
  "id, order_number, customer_name, payment_method, payment_reference, payment_receipt_url, total_amount, created_at" as const

const LOW_STOCK_PRODUCT_COLUMNS =
  "id, name, stock_quantity, low_stock_threshold" as const

const EXPIRING_PRODUCT_COLUMNS =
  "id, name, expiration_date, stock_quantity" as const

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

    if (monthKey === currentMonthKey) currentCount += 1
    else if (monthKey === previousMonthKey) previousCount += 1
  }

  return {
    currentCount,
    previousCount,
    changePercent: computeChangePercent(currentCount, previousCount),
  }
}

function buildMonthlyComparison(
  rows: Array<{
    amount: number | string | null
    created_at: string
  }>,
  now: Date
): MonthlyMetricComparison {
  const currentMonthKey = getStoreMonthKey(now)
  const previousMonthKey = getPreviousMonthKey(currentMonthKey)

  let currentSyp = 0
  let previousSyp = 0

  for (const row of rows) {
    const d = new Date(row.created_at)
    if (Number.isNaN(d.getTime())) continue
    const monthKey = getStoreMonthKey(d)
    const amount = Number(row.amount || 0)

    if (monthKey === currentMonthKey) currentSyp += amount
    else if (monthKey === previousMonthKey) previousSyp += amount
  }

  return {
    currentUsd: 0,
    currentSyp,
    previousUsd: 0,
    previousSyp,
    changePercent: computeChangePercent(currentSyp, previousSyp),
  }
}

function buildLast30DaysSales(
  storeRows: Array<{ total_amount: number | string | null; created_at: string }>,
  posRows: Array<{ total_amount: number | string | null; created_at: string }>,
  locale: string,
  now: Date
): {
  points: DailySalesPoint[]
  totalUsd: number
  totalSyp: number
  totalPosSyp: number
} {
  const bucketMap = new Map<
    string,
    { label: string; usd: number; syp: number; storeSyp: number; posSyp: number }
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
        storeSyp: 0,
        posSyp: 0,
      })
      orderedKeys.push(key)
    }
  }

  for (const row of storeRows) {
    const dayKey = getStoreDateKey(new Date(row.created_at))
    const entry = bucketMap.get(dayKey)
    if (!entry) continue
    const amount = Number(row.total_amount || 0)
    entry.storeSyp += amount
    entry.syp += amount
  }

  for (const row of posRows) {
    const dayKey = getStoreDateKey(new Date(row.created_at))
    const entry = bucketMap.get(dayKey)
    if (!entry) continue
    const amount = Number(row.total_amount || 0)
    entry.posSyp += amount
    entry.syp += amount
  }

  let totalSyp = 0
  let totalPosSyp = 0

  const points: DailySalesPoint[] = orderedKeys.map((key) => {
    const entry = bucketMap.get(key) ?? {
      label: key,
      usd: 0,
      syp: 0,
      storeSyp: 0,
      posSyp: 0,
    }
    totalSyp += entry.syp
    totalPosSyp += entry.posSyp
    return {
      date: key,
      label: entry.label,
      usd: 0,
      syp: entry.syp,
      storeSyp: entry.storeSyp,
      posSyp: entry.posSyp,
    }
  })

  return { points, totalUsd: 0, totalSyp, totalPosSyp }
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
  const byDayMap = new Map<string, DailyExchangeRatePoint>()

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
      date: dayKey,
      label: formatStoreDateLabel(dateObj, locale),
      storeRate: computedStoreRate,
      rawSell,
      rawBuy,
    })
  }

  const latestStoreRate = latestRow
    ? latestRow.store_rate != null
      ? Number(latestRow.store_rate)
      : Math.ceil(Number(latestRow.raw_sell || latestRow.raw_buy || 0))
    : null

  return {
    points: Array.from(byDayMap.values()),
    latestStoreRate,
    latestRawSell: latestRow ? Number(latestRow.raw_sell ?? 0) : null,
    latestRawBuy: latestRow ? Number(latestRow.raw_buy ?? 0) : null,
  }
}

export async function getDashboardOverviewData(
  locale = "ar"
): Promise<DashboardOverviewData> {
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { userId: null, isAdmin: false, adminStats: null }
  }

  const { data: adminCheck } = await supabase.rpc("is_admin")
  if (!Boolean(adminCheck)) {
    return { userId: user.id, isAdmin: false, adminStats: null }
  }

  const now = new Date()
  const todayStoreKey = getStoreDateKey(now)
  const lookbackStartIso = new Date(
    now.getTime() - 100 * 24 * 60 * 60 * 1000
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
    pendingReceiptsRes,
    usersCountRes,
    supportTicketsRes,
    productsStockRes,
    expiringProductsRes,
    recentStoreOrdersRes,
    exchangeRatesRes,
    exchangeRateHistoryRes,
    posSalesWindowRes,
    posReturnsRecentRes,
    posCreditLedgerRes,
    posBlockedCreditRes,
    posLatestShiftRes,
    orderItemsProfitRes,
    posSaleItemsProfitRes,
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
    supabase
      .from("orders")
      .select(PENDING_RECEIPT_COLUMNS, { count: "exact" })
      .eq("payment_status", "pending")
      .neq("status", "cancelled")
      .or(
        "payment_receipt_url.not.is.null,payment_reference.not.is.null,payment_method.eq.sham_cash"
      )
      .order("created_at", { ascending: false })
      .limit(TOP_LIST_LIMIT)
      .returns<PendingReceiptOrder[]>(),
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
      .from("products")
      .select(EXPIRING_PRODUCT_COLUMNS)
      .eq("is_active", true)
      .not("expiration_date", "is", null)
      .order("expiration_date", { ascending: true })
      .limit(30)
      .returns<
        Array<Pick<OrderRow, never> & {
          id: string
          name: string
          expiration_date: string | null
          stock_quantity: number
        }>
      >(),
    supabase
      .from("orders")
      .select(ADMIN_RECENT_ORDER_COLUMNS)
      .order("created_at", { ascending: false })
      .limit(RECENT_ORDERS_LIMIT)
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
      .gte("created_at", lookbackStartIso),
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
    supabase
      .from("order_items")
      .select(
        "product_id, product_name, quantity, line_total, line_profit, created_at, orders!inner(status, payment_status)"
      )
      .neq("orders.status", "cancelled")
      .eq("orders.payment_status", "paid")
      .gte("created_at", lookbackStartIso),
    supabase
      .from("pos_sale_items")
      .select(
        "product_id, product_name, quantity, line_total, line_profit, created_at, pos_sales!inner(status)"
      )
      .neq("pos_sales.status", "voided")
      .gte("created_at", lookbackStartIso),
  ])

  const posWindowRows = posSalesWindowRes.data ?? []

  let todaySalesCount = 0
  let todayGrossSalesSyp = 0
  let todayCashCollectedSyp = 0
  let todayCreditCreatedSyp = 0

  for (const row of posWindowRows) {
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

  const todayPosNetSalesSyp = Math.max(
    0,
    todayGrossSalesSyp - todayTotalRefundsSyp
  )

  const paidRows = paidOrdersWindowRes.data ?? []
  let todayStoreSalesSyp = 0
  for (const row of paidRows) {
    const d = new Date(row.created_at)
    if (!Number.isNaN(d.getTime()) && getStoreDateKey(d) === todayStoreKey) {
      todayStoreSalesSyp += Number(row.total_amount ?? 0)
    }
  }

  let totalDebit = 0
  let totalCredit = 0
  for (const entry of posCreditLedgerRes.data ?? []) {
    const amount = Number(entry.amount ?? 0)
    if (entry.direction === "debit") totalDebit += amount
    else if (entry.direction === "credit") totalCredit += amount
  }

  const latestShift = posLatestShiftRes.data?.[0] ?? null
  const posStats: PosOverviewStats = {
    todaySalesCount,
    todayNetSalesSyp: todayPosNetSalesSyp,
    todayCashCollectedSyp,
    todayCreditCreatedSyp,
    todayCashRefundsSyp,
    totalOutstandingCreditSyp: Math.max(0, totalDebit - totalCredit),
    blockedCreditProfilesCount: posBlockedCreditRes.count ?? 0,
    isTodayShiftClosed: latestShift?.shift_date === todayStoreKey,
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
  const salesMonthly = buildMonthlyComparison(
    paidRows.map((r) => ({ amount: r.total_amount, created_at: r.created_at })),
    now
  )
  const combinedSalesMonthly = buildMonthlyComparison(
    [
      ...paidRows.map((r) => ({
        amount: r.total_amount,
        created_at: r.created_at,
      })),
      ...posWindowRows.map((r) => ({
        amount: r.total_amount,
        created_at: r.created_at,
      })),
    ],
    now
  )
  const cancelledMonthly = buildMonthlyComparison(
    (cancelledOrdersWindowRes.data ?? []).map((r) => ({
      amount: r.total_amount,
      created_at: r.created_at,
    })),
    now
  )

  const profitRows = [
    ...(orderItemsProfitRes.data ?? []).map((item) => ({
      amount: item.line_profit ?? 0,
      created_at: item.created_at,
    })),
    ...(posSaleItemsProfitRes.data ?? []).map((item) => ({
      amount: item.line_profit ?? 0,
      created_at: item.created_at,
    })),
  ]
  const grossProfitMonthly = buildMonthlyComparison(profitRows, now)

  const thirtyOneDaysAgoDate = new Date(thirtyOneDaysAgoIso)
  const totalGrossProfit30DaysSyp = profitRows.reduce((sum, item) => {
    const d = new Date(item.created_at)
    return !Number.isNaN(d.getTime()) && d >= thirtyOneDaysAgoDate
      ? sum + Number(item.amount ?? 0)
      : sum
  }, 0)

  const topMap = new Map<string, TopSellingProduct>()
  const ingestTopItem = (item: {
    product_id: string | null
    product_name: string
    quantity: number
    line_total: number | string | null
    line_profit: number | string | null
  }) => {
    const key = item.product_id || item.product_name.trim().toLowerCase()
    const current = topMap.get(key) ?? {
      key,
      product_id: item.product_id,
      name: item.product_name,
      quantity: 0,
      revenue_syp: 0,
      profit_syp: 0,
    }
    current.quantity += Number(item.quantity ?? 0)
    current.revenue_syp += Number(item.line_total ?? 0)
    current.profit_syp += Number(item.line_profit ?? 0)
    topMap.set(key, current)
  }

  for (const item of orderItemsProfitRes.data ?? []) ingestTopItem(item)
  for (const item of posSaleItemsProfitRes.data ?? []) ingestTopItem(item)

  const topSellingItems = Array.from(topMap.values())
    .sort((a, b) => b.quantity - a.quantity || b.revenue_syp - a.revenue_syp)
    .slice(0, TOP_LIST_LIMIT)

const todayMs = new Date(`${todayStoreKey}T00:00:00Z`).getTime()
  const expiringSoonItems = (expiringProductsRes.data ?? []).reduce<
    ExpiringProduct[]
  >((acc, item) => {
    if (acc.length >= TOP_LIST_LIMIT || !item.expiration_date) return acc
    const expMs = new Date(`${item.expiration_date}T00:00:00Z`).getTime()
    if (Number.isNaN(expMs)) return acc
    const daysRemaining = Math.ceil((expMs - todayMs) / (24 * 60 * 60 * 1000))
    if (daysRemaining > EXPIRING_WINDOW_DAYS) return acc

    acc.push({
      id: item.id,
      name: item.name,
      expiration_date: item.expiration_date,
      stock_quantity: item.stock_quantity,
      days_remaining: daysRemaining,
    })
    return acc
  }, [])

  const ticketRows = supportTicketsRes.data ?? []
  let openTickets = 0
  let answeredTickets = 0
  let closedTickets = 0
  for (const row of ticketRows) {
    if (row.status === "open") openTickets += 1
    else if (row.status === "answered") answeredTickets += 1
    else if (row.status === "closed") closedTickets += 1
  }

  const { points, totalUsd, totalSyp, totalPosSyp } = buildLast30DaysSales(
    paidRows,
    posWindowRows,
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
    .slice(0, TOP_LIST_LIMIT)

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
    (r) => new Date(r.created_at) >= thirtyOneDaysAgoDate
  )
  const storeSales30DaysSyp = Math.max(0, totalSyp - totalPosSyp)

  const adminStats: AdminOverviewStats = {
    totalOrdersCount: allOrdersCountRes.count ?? 0,
    ordersMonthly,
    pendingVerificationCount: pendingOrdersRes.count ?? 0,
    activeOrdersCount: activeStoreOrdersRes.count ?? 0,
    cancelledOrdersCount: cancelledOrdersCountRes.count ?? 0,
    salesMonthly,
    combinedSalesMonthly,
    grossProfitMonthly,
    cancelledMonthly,

    todayCombinedSalesSyp: todayStoreSalesSyp + todayPosNetSalesSyp,
    totalCombinedSales30DaysSyp: totalSyp,
    totalStoreSales30DaysSyp: storeSales30DaysSyp,
    totalPosSales30DaysSyp: totalPosSyp,
    totalGrossProfit30DaysSyp,

    supportTickets: {
      total: ticketRows.length,
      open: openTickets,
      answered: answeredTickets,
      closed: closedTickets,
    },
    pos: posStats,

    salesLast30Days: points,
    totalSales30DaysUsd: totalUsd,
    totalSales30DaysSyp: storeSales30DaysSyp,

    exchangeRateHistory30Days,
    latestStoreRate,
    latestRawSell,
    latestRawBuy,
    pendingReviewsCount: pendingReviewsRes.count ?? 0,
    pendingReceiptsCount: pendingReceiptsRes.count ?? 0,
    pendingReceiptOrders: pendingReceiptsRes.data ?? [],
    topSellingItems,
    expiringSoonItems,
    lowStockItems,
    recentStoreOrders,
    latestExchangeRates: exchangeRatesRes.data ?? [],
    totalUsersCount: usersCountRes.count ?? 0,
    avgOrderValueUsd: 0,
    avgOrderValueSyp:
      sypOrdersInWindow.length > 0
        ? storeSales30DaysSyp / sypOrdersInWindow.length
        : 0,
    paidOrdersRatioPercent,
  }

  return {
    userId: user.id,
    isAdmin: true,
    adminStats,
  }
}
