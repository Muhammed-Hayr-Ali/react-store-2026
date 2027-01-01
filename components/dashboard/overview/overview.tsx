"use client"

/**
 * @file components/dashboard/overview/overview.tsx
 * @role Client view rendering Admin dashboard KPI cards, POS & credit KPIs, 30-day SYP sales chart, exchange rate bar chart with manual refresh, responsive recent orders table, stock alerts, and Motion animations.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
} from "recharts"
import {
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowUpLeftIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  DollarSignIcon,
  GaugeIcon,
  LifeBuoyIcon,
  LockKeyholeIcon,
  MessageSquareWarningIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  UsersIcon,
  WalletIcon,
  XCircleIcon,
} from "lucide-react"

import type {
  DailyExchangeRatePoint,
  DailySalesPoint,
  DashboardOverviewData,
  MonthlyMetricComparison,
} from "@/lib/actions/overview/types"
import type { OrderStatus } from "@/lib/actions/orders"
import { refreshExchangeRate } from "@/lib/actions/exchange-rate"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart"
import {
  AnimatedNumber,
  MotionCard,
  MotionStaggerGroup,
} from "@/components/dashboard/dashboard-motion"
import { StorageImage } from "@/components/shared/storage-image"

interface OverviewProps {
  data: DashboardOverviewData
  locale: string
}

const NUMBER_LOCALE = "en-US"

function CurrencyAmount({
  amount,
  locale,
  currency = "SYP",
  className,
  symbolClassName,
}: {
  amount: number
  locale: string
  currency?: string
  className?: string
  symbolClassName?: string
}) {
  const isArabic = locale.startsWith("ar")
  const formattedNumber = Math.round(Number(amount || 0)).toLocaleString(
    NUMBER_LOCALE
  )

  const codeNode = (
    <span
      dir="ltr"
      className={
        symbolClassName ??
        "text-[0.72em] font-normal tracking-normal text-muted-foreground"
      }
    >
      {currency}
    </span>
  )

  const valueNode = (
    <bdi dir="ltr" className="tabular-nums">
      {formattedNumber}
    </bdi>
  )

  return (
    <span
      className={`inline-flex items-baseline gap-1.5 whitespace-nowrap ${className ?? ""}`}
    >
      {isArabic ? (
        <>
          {codeNode}
          {valueNode}
        </>
      ) : (
        <>
          {valueNode}
          {codeNode}
        </>
      )}
    </span>
  )
}

const ORDER_STATUS_DOT: Record<OrderStatus, string> = {
  pending: "bg-amber-500 ring-amber-500/20",
  confirmed: "bg-blue-500 ring-blue-500/20",
  processing: "bg-purple-500 ring-purple-500/20",
  shipped: "bg-indigo-500 ring-indigo-500/20",
  delivered: "bg-emerald-500 ring-emerald-500/20",
  cancelled: "bg-red-500 ring-red-500/20",
}

const LEGEND_ORDER_STATUSES = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "cancelled",
] as const

function CustomerAvatarCircle({
  name,
  avatarUrl,
}: {
  name: string
  avatarUrl: string | null
}) {
  const initial = name.trim().charAt(0).toUpperCase() || "?"

  if (avatarUrl) {
    return (
      <div className="relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[50%] border border-border bg-muted corner-squircle">
        <StorageImage
          src={avatarUrl}
          bucket="avatars"
          alt={name}
          nativeImg
          className="size-full object-cover"
        />
      </div>
    )
  }

  return (
    <div
      aria-hidden="true"
      className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-[50%] border border-border bg-primary/10 text-xs font-bold text-primary corner-squircle"
    >
      {initial}
    </div>
  )
}

function ComparisonBadge({
  changePercent,
  positiveWhenHigher,
}: {
  changePercent: number | null
  positiveWhenHigher: boolean
}) {
  const t = useTranslations("DashboardPage")

  if (changePercent === null) {
    return (
      <Badge variant="outline" className="text-[10px] font-medium tabular-nums">
        {t("NO_PRIOR_MONTH_DATA")}
      </Badge>
    )
  }

  const isHigher = changePercent >= 0
  const isFavorable = positiveWhenHigher ? isHigher : !isHigher
  const Icon = isHigher ? ArrowUpRightIcon : ArrowDownRightIcon
  const formattedPercent = isHigher ? `+${changePercent}%` : `${changePercent}%`

  return (
    <Badge
      variant="outline"
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
        isFavorable
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "border-destructive/30 bg-destructive/10 text-destructive"
      }`}
    >
      <Icon className="size-3" />
      <span>{t("VS_LAST_MONTH", { percent: formattedPercent })}</span>
    </Badge>
  )
}

function MonthlySalesCard({
  title,
  metric,
  icon,
  positiveWhenHigher,
  locale,
}: {
  title: string
  metric: MonthlyMetricComparison
  icon: React.ReactNode
  positiveWhenHigher: boolean
  locale: string
}) {
  const t = useTranslations("DashboardPage")

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">
          {title}
        </span>
        <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          {icon}
        </div>
      </div>

      <div className="space-y-1 tabular-nums">
        <div className="text-xl font-bold tracking-tight text-foreground">
          <CurrencyAmount amount={metric.currentSyp} locale={locale} />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <ComparisonBadge
          changePercent={metric.changePercent}
          positiveWhenHigher={positiveWhenHigher}
        />
        <span className="text-[11px] text-muted-foreground tabular-nums">
          {t("PREVIOUS_MONTH_LABEL")}{" "}
          <CurrencyAmount
            amount={metric.previousSyp}
            locale={locale}
            symbolClassName="text-[10px] font-normal text-muted-foreground"
          />
        </span>
      </div>
    </div>
  )
}

function Sales30DaysChart({
  points,
  totalSyp,
  locale,
}: {
  points: DailySalesPoint[]
  totalSyp: number
  locale: string
}) {
  const t = useTranslations("DashboardPage")
  const [chartType, setChartType] = React.useState<"bar" | "area">("bar")

  const chartConfig = React.useMemo<ChartConfig>(
    () => ({
      syp: {
        label: t("CURRENCY_SYP_LABEL"),
        color: "var(--chart-2, hsl(var(--primary)))",
      },
    }),
    [t]
  )

  return (
    <div className="flex h-full flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <span className="text-xs font-medium text-muted-foreground">
            {t("SALES_30_DAYS_TITLE")}
          </span>

          <div className="flex flex-wrap items-center gap-3 pt-0.5 tabular-nums">
            <div className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: "var(--color-syp)" }}
              />
              <CurrencyAmount
                amount={totalSyp}
                locale={locale}
                className="text-lg font-bold text-foreground"
              />
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            {t("SALES_30_DAYS_HINT")}
          </p>
        </div>

        <div
          role="group"
          aria-label={t("SALES_30_DAYS_TITLE")}
          className="inline-flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5"
        >
          <button
            type="button"
            onClick={() => setChartType("bar")}
            aria-pressed={chartType === "bar"}
            className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${
              chartType === "bar"
                ? "bg-background text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <BarChart3Icon className="size-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setChartType("area")}
            aria-pressed={chartType === "area"}
            className={`inline-flex size-7 items-center justify-center rounded-md transition-colors ${
              chartType === "area"
                ? "bg-background text-primary shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <TrendingUpIcon className="size-3.5" />
          </button>
        </div>
      </div>

      <ChartContainer config={chartConfig} className="h-44 w-full">
        {chartType === "bar" ? (
          <BarChart
            data={points}
            margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={6}
            />
            <YAxis hide domain={[0, "auto"]} />
            <ChartTooltip
              cursor={{ fill: "hsl(var(--muted) / 0.45)" }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value) => (
                    <CurrencyAmount
                      amount={Number(value ?? 0)}
                      locale={locale}
                      className="font-sans text-xs font-semibold text-foreground"
                      symbolClassName="text-[10px] font-normal text-muted-foreground"
                    />
                  )}
                />
              }
            />
            <Bar dataKey="syp" fill="var(--color-syp)" radius={[3, 3, 0, 0]} />
          </BarChart>
        ) : (
          <AreaChart
            data={points}
            margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
          >
            <defs>
              <linearGradient id="fillSyp30d" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-syp)"
                  stopOpacity={0.28}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-syp)"
                  stopOpacity={0.02}
                />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={6}
            />
            <YAxis hide domain={[0, "auto"]} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value) => (
                    <CurrencyAmount
                      amount={Number(value ?? 0)}
                      locale={locale}
                      className="font-sans text-xs font-semibold text-foreground"
                      symbolClassName="text-[10px] font-normal text-muted-foreground"
                    />
                  )}
                />
              }
            />
            <Area
              dataKey="syp"
              type="monotone"
              fill="url(#fillSyp30d)"
              stroke="var(--color-syp)"
              strokeWidth={2}
            />
          </AreaChart>
        )}
      </ChartContainer>
    </div>
  )
}

function ExchangeRate30DaysCard({
  points,
  latestStoreRate,
  latestRawSell,
  latestRawBuy,
  locale,
}: {
  points: DailyExchangeRatePoint[]
  latestStoreRate: number | null
  latestRawSell: number | null
  latestRawBuy: number | null
  locale: string
}) {
  const t = useTranslations("DashboardPage")
  const format = useFormatter()
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const initialLastUpdated = React.useMemo(() => {
    const latestPoint = points.length > 0 ? points[points.length - 1] : null
    if (!latestPoint?.date) return null
    const parsed = new Date(latestPoint.date)
    if (Number.isNaN(parsed.getTime())) return latestPoint.label || null
    return format.dateTime(parsed, {
      dateStyle: "short",
      timeStyle: "short",
      numberingSystem: "latn",
    })
  }, [points, format])

  const [manualLastUpdated, setManualLastUpdated] = React.useState<
    string | null
  >(null)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const displayedLastUpdated = manualLastUpdated ?? initialLastUpdated

  const chartConfig = React.useMemo<ChartConfig>(
    () => ({
      storeRate: {
        label: t("STORE_RATE_SERIES_LABEL"),
        color: "var(--chart-1, #10b981)",
      },
      rawSell: {
        label: t("SELL_RATE_SERIES_LABEL"),
        color: "var(--chart-2, hsl(var(--primary)))",
      },
      rawBuy: {
        label: t("BUY_RATE_SERIES_LABEL"),
        color: "var(--chart-3, #f59e0b)",
      },
    }),
    [t]
  )

  const handleManualRefresh = () => {
    setErrorMessage(null)
    startTransition(async () => {
      const res = await refreshExchangeRate({
        currencyCode: "USD",
        city: "damascus",
        unit: "new",
      })

      if (!res.ok) {
        setErrorMessage(res.error || t("EXCHANGE_RATE_REFRESH_ERROR"))
        return
      }

      const refreshedDate =
        "updated_at" in res && res.updated_at
          ? new Date(String(res.updated_at))
          : new Date()
      const formattedTime = Number.isNaN(refreshedDate.getTime())
        ? format.dateTime(new Date(), {
            dateStyle: "short",
            timeStyle: "short",
            numberingSystem: "latn",
          })
        : format.dateTime(refreshedDate, {
            dateStyle: "short",
            timeStyle: "short",
            numberingSystem: "latn",
          })

      setManualLastUpdated(formattedTime)
      router.refresh()
    })
  }

  const displayStoreRate = latestStoreRate ?? 0
  const displaySellRate = latestRawSell ?? 0
  const displayBuyRate = latestRawBuy ?? 0

  return (
    <div className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
      <div className="space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <span className="text-xs font-medium text-muted-foreground">
              {t("APPROVED_EXCHANGE_RATE_TITLE")}
            </span>

            <div className="flex items-baseline gap-2 tabular-nums">
              {displayStoreRate > 0 ? (
                <CurrencyAmount
                  amount={displayStoreRate}
                  locale={locale}
                  className="text-xl font-bold text-foreground"
                />
              ) : (
                <bdi className="text-xl font-bold text-foreground">—</bdi>
              )}
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleManualRefresh}
            disabled={isPending}
            className="h-7 gap-1.5 px-2.5 text-xs"
          >
            <RefreshCwIcon
              className={`size-3.5 ${isPending ? "animate-spin" : ""}`}
            />
            <span>
              {isPending
                ? t("EXCHANGE_RATE_REFRESHING")
                : t("EXCHANGE_RATE_REFRESH_BTN")}
            </span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-muted-foreground tabular-nums">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: "var(--color-rawSell)" }}
              />
              {t("SELL_RATE_SERIES_LABEL")}:{" "}
              <bdi className="font-semibold text-foreground">
                {displaySellRate > 0
                  ? displaySellRate.toLocaleString(NUMBER_LOCALE)
                  : "—"}
              </bdi>
            </span>

            <span className="inline-flex items-center gap-1">
              <span
                className="size-2 rounded-full"
                style={{ backgroundColor: "var(--color-rawBuy)" }}
              />
              {t("BUY_RATE_SERIES_LABEL")}:{" "}
              <bdi className="font-semibold text-foreground">
                {displayBuyRate > 0
                  ? displayBuyRate.toLocaleString(NUMBER_LOCALE)
                  : "—"}
              </bdi>
            </span>
          </div>

          {displayedLastUpdated && (
            <span className="text-muted-foreground">
              {t("LAST_UPDATED_LABEL")}:{" "}
              <bdi className="font-medium text-foreground">
                {displayedLastUpdated}
              </bdi>
            </span>
          )}
        </div>

        {errorMessage && (
          <p className="text-[11px] text-destructive">{errorMessage}</p>
        )}
      </div>

      {points.length > 0 ? (
        <ChartContainer config={chartConfig} className="h-44 w-full">
          <BarChart
            data={points}
            margin={{ top: 6, right: 6, left: 6, bottom: 0 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={6}
              interval="preserveStartEnd"
            />
            <YAxis hide domain={[0, "dataMax + 20"]} />
            <ChartTooltip
              cursor={{ fill: "hsl(var(--muted) / 0.45)" }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value) => (
                    <CurrencyAmount
                      amount={Number(value ?? 0)}
                      locale={locale}
                      className="font-sans text-xs font-semibold text-foreground"
                      symbolClassName="text-[10px] font-normal text-muted-foreground"
                    />
                  )}
                />
              }
            />
            <Bar
              dataKey="storeRate"
              fill="var(--color-storeRate)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
      ) : (
        <div className="flex h-44 items-center justify-center text-xs text-muted-foreground">
          {t("NO_EXCHANGE_RATE_HISTORY")}
        </div>
      )}
    </div>
  )
}

export function Overview({ data, locale }: OverviewProps) {
  const tOrders = useTranslations("OrdersManagement")
  const t = useTranslations("DashboardPage")
  const format = useFormatter()
  const ArrowIcon = locale === "ar" ? ArrowUpLeftIcon : ArrowUpRightIcon

  const { isAdmin, adminStats } = data

  if (!isAdmin || !adminStats) {
    return null
  }

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-2 py-4 md:px-4 md:py-6">
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              {t("ADMIN_OVERVIEW_TITLE")}
            </h1>
            <p className="text-xs text-muted-foreground">
              {t("ADMIN_OVERVIEW_DESC")}
            </p>
          </div>

          <Button asChild variant="outline" size="sm" className="h-8 text-xs">
            <Link href={`/${locale}/dashboard/orders`}>
              <span>{t("MANAGE_ORDERS_CTA")}</span>
              <ArrowIcon className="ms-1.5 size-3.5" />
            </Link>
          </Button>
        </div>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <MotionCard interactive>
            <Link
              href={`/${locale}/dashboard/orders`}
              className="group flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("ORDERS_CARD_TITLE")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShoppingBagIcon className="size-4" />
                </div>
              </div>

              <div className="space-y-1 tabular-nums">
                <div className="text-2xl font-bold text-foreground">
                  <AnimatedNumber
                    value={adminStats.ordersMonthly.currentCount}
                    locale={NUMBER_LOCALE}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <ComparisonBadge
                    changePercent={adminStats.ordersMonthly.changePercent}
                    positiveWhenHigher={true}
                  />
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    {t("PREVIOUS_MONTH_LABEL")}{" "}
                    <bdi className="font-medium text-foreground">
                      {adminStats.ordersMonthly.previousCount.toLocaleString(
                        NUMBER_LOCALE
                      )}
                    </bdi>
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 rounded-full border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 tabular-nums dark:text-amber-400"
                >
                  <ClockIcon className="size-3" />
                  <span>
                    {t("PENDING_ORDERS_KPI")}:{" "}
                    {adminStats.pendingVerificationCount.toLocaleString(
                      NUMBER_LOCALE
                    )}
                  </span>
                </Badge>

                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 rounded-full border-destructive/30 bg-destructive/10 px-2 py-0.5 text-[10px] font-semibold text-destructive tabular-nums"
                >
                  <XCircleIcon className="size-3" />
                  <span>
                    {t("CANCELLED_ORDERS_KPI")}:{" "}
                    {adminStats.cancelledOrdersCount.toLocaleString(
                      NUMBER_LOCALE
                    )}
                  </span>
                </Badge>

                <span className="ms-auto text-[11px] text-muted-foreground tabular-nums">
                  {t("ACTIVE_IN_PIPELINE", {
                    count: adminStats.activeOrdersCount,
                  })}
                </span>
              </div>
            </Link>
          </MotionCard>

          <MotionCard>
            <MonthlySalesCard
              title={t("SALES_CARD_TITLE")}
              metric={adminStats.salesMonthly}
              icon={<DollarSignIcon className="size-4" />}
              positiveWhenHigher={true}
              locale={locale}
            />
          </MotionCard>

          <MotionCard interactive>
            <Link
              href={`/${locale}/dashboard/support`}
              className="group flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("SUPPORT_TICKETS_CARD_TITLE")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <LifeBuoyIcon className="size-4" />
                </div>
              </div>

              <div className="space-y-1 tabular-nums">
                <div className="text-2xl font-bold text-foreground">
                  <AnimatedNumber
                    value={adminStats.supportTickets.total}
                    locale={NUMBER_LOCALE}
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  {t("SUPPORT_TICKETS_HINT")}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 rounded-full border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-700 tabular-nums dark:text-amber-400"
                >
                  <ClockIcon className="size-3" />
                  <span>
                    {t("TICKETS_OPEN_KPI")}:{" "}
                    {adminStats.supportTickets.open.toLocaleString(
                      NUMBER_LOCALE
                    )}
                  </span>
                </Badge>

                <Badge
                  variant="outline"
                  className="inline-flex items-center gap-1 rounded-full border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 tabular-nums dark:text-emerald-400"
                >
                  <CheckCircle2Icon className="size-3" />
                  <span>
                    {t("TICKETS_ANSWERED_KPI")}:{" "}
                    {adminStats.supportTickets.answered.toLocaleString(
                      NUMBER_LOCALE
                    )}
                  </span>
                </Badge>

                <span className="ms-auto text-[11px] text-muted-foreground tabular-nums">
                  {t("TICKETS_CLOSED_COUNT", {
                    count: adminStats.supportTickets.closed,
                  })}
                </span>
              </div>
            </Link>
          </MotionCard>
        </MotionStaggerGroup>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MotionCard interactive>
            <Link
              href={`/${locale}/pos`}
              className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("POS_TODAY_SALES_TITLE")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <BanknoteIcon className="size-4" />
                </div>
              </div>
              <div className="space-y-1 tabular-nums">
                <div className="text-xl font-bold text-foreground">
                  <CurrencyAmount
                    amount={adminStats.pos.todayNetSalesSyp}
                    locale={locale}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  {t("POS_TODAY_SALES_COUNT", {
                    count: adminStats.pos.todaySalesCount,
                  })}
                </p>
              </div>
              <div className="text-[11px] text-muted-foreground tabular-nums">
                {t("POS_TODAY_CASH_COLLECTED")}:{" "}
                <CurrencyAmount
                  amount={adminStats.pos.todayCashCollectedSyp}
                  locale={locale}
                  className="font-medium text-foreground"
                  symbolClassName="text-[10px] font-normal text-muted-foreground"
                />
              </div>
            </Link>
          </MotionCard>

          <MotionCard className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t("POS_OUTSTANDING_CREDIT_TITLE")}
              </span>
              <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                <WalletIcon className="size-4" />
              </div>
            </div>
            <div className="space-y-1 tabular-nums">
              <div className="text-xl font-bold text-foreground">
                <CurrencyAmount
                  amount={adminStats.pos.totalOutstandingCreditSyp}
                  locale={locale}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t("POS_TODAY_CREDIT_CREATED")}:{" "}
                <CurrencyAmount
                  amount={adminStats.pos.todayCreditCreatedSyp}
                  locale={locale}
                  className="font-medium text-foreground"
                  symbolClassName="text-[10px] font-normal text-muted-foreground"
                />
              </p>
            </div>
            <div>
              <Badge
                variant="outline"
                className="rounded-full px-2 py-0.5 text-[10px] font-medium tabular-nums"
              >
                {t("POS_BLOCKED_PROFILES_COUNT", {
                  count: adminStats.pos.blockedCreditProfilesCount,
                })}
              </Badge>
            </div>
          </MotionCard>

          <MotionCard className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t("POS_TODAY_REFUNDS_TITLE")}
              </span>
              <div className="flex size-8 items-center justify-center rounded-lg bg-destructive/10 text-destructive">
                <RotateCcwIcon className="size-4" />
              </div>
            </div>
            <div className="space-y-1 tabular-nums">
              <div className="text-xl font-bold text-foreground">
                <CurrencyAmount
                  amount={adminStats.pos.todayCashRefundsSyp}
                  locale={locale}
                />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {t("POS_TODAY_REFUNDS_HINT")}
              </p>
            </div>
          </MotionCard>

          <MotionCard className="flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-muted-foreground">
                {t("POS_SHIFT_STATUS_TITLE")}
              </span>
              <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <LockKeyholeIcon className="size-4" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Badge
                variant="outline"
                className={
                  adminStats.pos.isTodayShiftClosed
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                }
              >
                {adminStats.pos.isTodayShiftClosed
                  ? t("POS_SHIFT_CLOSED_TODAY")
                  : t("POS_SHIFT_OPEN_TODAY")}
              </Badge>
              {adminStats.pos.lastShiftDate && (
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {adminStats.pos.lastShiftDate}:{" "}
                  <CurrencyAmount
                    amount={adminStats.pos.lastShiftCashDifferenceSyp ?? 0}
                    locale={locale}
                    className="font-medium text-foreground"
                    symbolClassName="text-[10px] font-normal text-muted-foreground"
                  />
                </p>
              )}
            </div>
          </MotionCard>
        </MotionStaggerGroup>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <MotionCard>
            <Sales30DaysChart
              points={adminStats.salesLast30Days}
              totalSyp={adminStats.totalSales30DaysSyp}
              locale={locale}
            />
          </MotionCard>

          <MotionCard>
            <ExchangeRate30DaysCard
              points={adminStats.exchangeRateHistory30Days}
              latestStoreRate={adminStats.latestStoreRate}
              latestRawSell={adminStats.latestRawSell}
              latestRawBuy={adminStats.latestRawBuy}
              locale={locale}
            />
          </MotionCard>
        </MotionStaggerGroup>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4">
          <MotionCard className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                {t("RECENT_STORE_ORDERS_TITLE")}
              </h2>
              <Link
                href={`/${locale}/dashboard/orders`}
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("VIEW_ALL_LINK")}
              </Link>
            </div>

            {adminStats.recentStoreOrders.length > 0 ? (
              <div className="space-y-3">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-start text-xs">
                    <thead>
                      <tr className="border-b border-border/70 text-[11px] font-medium text-muted-foreground">
                        <th className="py-2 pe-2 text-start">
                          {t("COL_CUSTOMER")}
                        </th>
                        <th className="hidden px-2 py-2 text-start md:table-cell">
                          {t("COL_CITY")}
                        </th>
                        <th className="px-2 py-2 text-start">
                          {t("COL_AMOUNT")}
                        </th>
                        <th className="px-2 py-2 text-center md:text-start">
                          {t("COL_STATUS")}
                        </th>
                        <th className="py-2 ps-2 text-end">
                          {t("COL_DATE")}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {adminStats.recentStoreOrders.map((order) => {
                        const statusKey = order.status as OrderStatus
                        const statusLabel = tOrders(
                          `STATUS_${statusKey.toUpperCase()}`
                        )

                        return (
                          <tr
                            key={order.id}
                            className="transition-colors hover:bg-muted/30"
                          >
                            <td className="py-2.5 pe-2">
                              <div className="flex items-center gap-2.5">
                                <div className="hidden md:block">
                                  <CustomerAvatarCircle
                                    name={order.customer_full_name}
                                    avatarUrl={order.customer_avatar}
                                  />
                                </div>
                                <div className="min-w-0">
                                  <div className="max-w-30 truncate font-medium text-foreground sm:max-w-45 md:max-w-none">
                                    {order.customer_full_name}
                                  </div>
                                  <div
                                    dir="ltr"
                                    className="font-mono text-[10px] text-muted-foreground"
                                  >
                                    #{order.order_number}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="hidden px-2 py-2.5 whitespace-nowrap text-muted-foreground md:table-cell">
                              {order.city}
                            </td>

                            <td className="px-2 py-2.5 whitespace-nowrap tabular-nums">
                              <CurrencyAmount
                                amount={order.total_amount}
                                locale={locale}
                                className="font-semibold text-foreground"
                                symbolClassName="text-[10px] font-normal text-muted-foreground"
                              />
                            </td>

                            <td className="px-2 py-2.5 text-center whitespace-nowrap md:text-start">
                              <span
                                title={statusLabel}
                                aria-label={statusLabel}
                                className={`inline-block size-2.5 rounded-full ring-4 md:hidden ${
                                  ORDER_STATUS_DOT[statusKey] ??
                                  "bg-muted-foreground ring-muted-foreground/20"
                                }`}
                              />

                              <Badge
                                variant="outline"
                                className={`hidden rounded-full px-2 py-0.5 text-[10px] font-medium md:inline-flex ${
                                  ORDER_STATUS_STYLES[statusKey] ?? ""
                                }`}
                              >
                                {statusLabel}
                              </Badge>
                            </td>

                            <td className="py-2.5 ps-2 text-end whitespace-nowrap text-[10px] text-muted-foreground tabular-nums md:text-[11px]">
                              {format.dateTime(new Date(order.created_at), {
                                dateStyle: "short",
                                timeStyle: "short",
                                numberingSystem: "latn",
                              })}
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-2.5 text-[11px] text-muted-foreground">
                  {LEGEND_ORDER_STATUSES.map((statusKey) => (
                    <div
                      key={statusKey}
                      className="inline-flex items-center gap-1.5"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2 rounded-full ring-2 ${ORDER_STATUS_DOT[statusKey]}`}
                      />
                      <span>
                        {tOrders(`STATUS_${statusKey.toUpperCase()}`)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex flex-1 items-center justify-center py-10 text-xs text-muted-foreground">
                {t("NO_STORE_ORDERS_YET")}
              </div>
            )}
          </MotionCard>
        </MotionStaggerGroup>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MotionCard interactive>
            <Link
              href={`/${locale}/dashboard/reviews`}
              className="group flex h-full flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("PENDING_REVIEWS_KPI")}
                </span>
                <div className="flex size-7 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquareWarningIcon className="size-3.5" />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-2xl font-bold text-foreground tabular-nums">
                  <AnimatedNumber
                    value={adminStats.pendingReviewsCount}
                    locale={NUMBER_LOCALE}
                  />
                </span>
                <span className="text-[11px] text-muted-foreground">
                  {t("AWAITING_MODERATION_HINT")}
                </span>
              </div>
            </Link>
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <AlertTriangleIcon className="size-4 text-amber-500" />
                <span>{t("LOW_STOCK_TITLE")}</span>
              </div>
              <Badge variant="secondary" className="text-[10px] tabular-nums">
                {adminStats.lowStockItems.length}
              </Badge>
            </div>

            {adminStats.lowStockItems.length > 0 ? (
              <ul className="divide-y divide-border/50 text-xs">
                {adminStats.lowStockItems.slice(0, 3).map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <span className="truncate font-medium text-foreground">
                      {item.name}
                    </span>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-destructive/30 bg-destructive/10 text-[10px] text-destructive tabular-nums"
                    >
                      {t("STOCK_LEFT", { count: item.stock_quantity })}
                    </Badge>
                  </li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center gap-2 py-2 text-xs text-muted-foreground">
                <CheckCircle2Icon className="size-4 text-emerald-500" />
                <span>{t("ALL_STOCK_HEALTHY")}</span>
              </div>
            )}
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("TOTAL_USERS_TITLE")}
              </span>
              <div className="flex size-7 items-center justify-center rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <UsersIcon className="size-3.5" />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold text-foreground tabular-nums">
                <AnimatedNumber
                  value={adminStats.totalUsersCount}
                  locale={NUMBER_LOCALE}
                />
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t("REGISTERED_ACCOUNTS_HINT")}
              </span>
            </div>
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-2 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("COLLECTION_AVG_ORDER_TITLE")}
              </span>
              <div className="flex size-7 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                <GaugeIcon className="size-3.5" />
              </div>
            </div>

            <div className="flex items-baseline justify-between gap-2 tabular-nums">
              <span className="text-2xl font-bold text-foreground">
                {adminStats.paidOrdersRatioPercent}%
              </span>
              <span className="text-[11px] text-muted-foreground">
                {t("PAID_ORDERS_30D_HINT")}
              </span>
            </div>

            <div className="text-[11px] text-muted-foreground tabular-nums">
              {t("AVG_ORDER_VALUE_LABEL")}{" "}
              <CurrencyAmount
                amount={adminStats.avgOrderValueSyp}
                locale={locale}
                className="font-medium text-foreground"
                symbolClassName="text-[10px] font-normal text-muted-foreground"
              />
            </div>
          </MotionCard>
        </MotionStaggerGroup>
      </section>
    </div>
  )
}
