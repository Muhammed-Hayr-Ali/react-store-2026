"use client"

/**
 * @file components/dashboard/overview/overview.tsx
 * @role Client view for the Admin dashboard: soft grey canvas with large
 * rounded cards, highlight KPIs, POS hero card, combined store+POS trends,
 * top selling, expiring soon, pending payment receipts, orders and details.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { Area, AreaChart, Bar, BarChart, Cell, XAxis, YAxis } from "recharts"
import {
  AlertTriangleIcon,
  ArrowDownRightIcon,
  ArrowUpLeftIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  BarChart3Icon,
  CalendarClockIcon,
  CheckCircle2Icon,
  ClockIcon,
  DollarSignIcon,
  FlameIcon,
  InfoIcon,
  LifeBuoyIcon,
  MessageSquareWarningIcon,
  PercentIcon,
  ReceiptTextIcon,
  RefreshCwIcon,
  ShoppingBagIcon,
  TrendingUpIcon,
  WalletIcon,
} from "lucide-react"

import type {
  DailyExchangeRatePoint,
  DailySalesPoint,
  DashboardOverviewData,
  SupportTicketsOverviewStats,
} from "@/lib/actions/overview/types"
import type { OrderStatus } from "@/lib/actions/orders"
import { refreshExchangeRate } from "@/lib/actions/exchange-rate"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { Badge } from "@/components/ui/badge"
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
import { cn } from "@/lib/utils"

interface OverviewProps {
  data: DashboardOverviewData
  locale: string
}

type Icon = React.ComponentType<{ className?: string }>

const NUMBER_LOCALE = "en-US"
const CARD = "rounded-3xl bg-background p-5"
const LOW_STOCK_LIMIT = 5
const DAYS_PER_BAR = 5
const CHART_CONFIG: ChartConfig = {}

const formatNumber = (value: number) =>
  Math.round(Number(value || 0)).toLocaleString(NUMBER_LOCALE)

function Money({
  amount,
  locale,
  className,
}: {
  amount: number
  locale: string
  className?: string
}) {
  const code = (
    <span dir="ltr" className="text-[0.6em] font-normal opacity-60">
      SYP
    </span>
  )
  const value = (
    <bdi dir="ltr" className="tabular-nums">
      {formatNumber(amount)}
    </bdi>
  )

  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 whitespace-nowrap",
        className
      )}
    >
      {locale.startsWith("ar") ? (
        <>
          {code}
          {value}
        </>
      ) : (
        <>
          {value}
          {code}
        </>
      )}
    </span>
  )
}

const ICON_CIRCLE =
  "flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary"

function CardHeader({
  icon: HeaderIcon,
  title,
  action,
}: {
  icon: Icon
  title: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
      <div className="flex min-h-9 min-w-0 items-center gap-2.5">
        <span className={ICON_CIRCLE}>
          <HeaderIcon className="size-4" />
        </span>
        <h2 className="min-w-0 text-sm font-semibold text-foreground">
          {title}
        </h2>
      </div>
      {action}
    </div>
  )
}

function OpenLink({
  href,
  label,
  locale,
}: {
  href: string
  label: string
  locale: string
}) {
  const ArrowIcon = locale === "ar" ? ArrowUpLeftIcon : ArrowUpRightIcon

  return (
    <Link
      href={href}
      aria-label={label}
      title={label}
      className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/60 text-foreground transition-colors hover:bg-muted"
    >
      <ArrowIcon className="size-4" />
    </Link>
  )
}

function DeltaChip({ changePercent }: { changePercent: number | null }) {
  const t = useTranslations("DashboardPage")
  if (changePercent === null) return null

  const isHigher = changePercent >= 0
  const Arrow = isHigher ? ArrowUpRightIcon : ArrowDownRightIcon
  const percent = `${isHigher ? "+" : ""}${changePercent}%`

  return (
    <span
      title={t("VS_LAST_MONTH", { percent })}
      className={cn(
        "inline-flex shrink-0 items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums",
        isHigher
          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "bg-destructive/10 text-destructive"
      )}
    >
      <Arrow className="size-3" />
      <bdi dir="ltr">{percent}</bdi>
    </span>
  )
}

function Highlight({
  icon: CardIcon,
  label,
  value,
  note,
  delta,
  visual,
}: {
  icon: Icon
  label: string
  value: React.ReactNode
  note?: React.ReactNode
  delta?: React.ReactNode
  visual: React.ReactNode
}) {
  return (
    <div
      className={cn(
        CARD,
        "flex h-full min-h-36 flex-col justify-between gap-4"
      )}
    >
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={ICON_CIRCLE}>
          <CardIcon className="size-4" />
        </span>
        <span className="min-w-0 text-xs font-medium text-foreground">
          {label}
        </span>
        {delta}
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="text-xl font-semibold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {value}
          </div>
          <div className="min-h-4 text-[11px] text-muted-foreground tabular-nums">
            {note}
          </div>
        </div>
        <div className="hidden shrink-0 sm:block">{visual}</div>
      </div>
    </div>
  )
}

function CompareBars({
  previous,
  current,
}: {
  previous: number
  current: number
}) {
  const max = Math.max(previous, current, 1)
  const height = (v: number) => `${Math.max(12, (v / max) * 100)}%`

  return (
    <div aria-hidden="true" className="flex h-10 items-end gap-1.5">
      <span
        className="w-3 rounded-full bg-primary/25"
        style={{ height: height(previous) }}
      />
      <span
        className="w-3 rounded-full bg-primary"
        style={{ height: height(current) }}
      />
    </div>
  )
}

function Donut({
  segments,
  className,
  children,
}: {
  segments: { value: number; className: string }[]
  className?: string
  children?: React.ReactNode
}) {
  const total = segments.reduce((sum, s) => sum + s.value, 0) || 1

  const arcs = segments.reduce<
    Array<{ length: number; offset: number; className: string }>
  >((acc, segment) => {
    const prev = acc.at(-1)
    const offset = prev ? prev.offset + prev.length : 0
    const length = (segment.value / total) * 100
    acc.push({ length, offset, className: segment.className })
    return acc
  }, [])

  return (
    <div className={cn("relative", className)}>
      <svg viewBox="0 0 36 36" className="size-full -rotate-90">
        <circle
          cx="18"
          cy="18"
          r="15.9155"
          fill="none"
          strokeWidth="3.5"
          className="stroke-muted"
        />
        {arcs.map((arc, index) =>
          arc.length > 0 ? (
            <circle
              key={index}
              cx="18"
              cy="18"
              r="15.9155"
              fill="none"
              strokeWidth="3.5"
              strokeDasharray={`${arc.length} ${100 - arc.length}`}
              strokeDashoffset={-arc.offset}
              className={arc.className}
            />
          ) : null
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  )
}

function SalesCard({
  points,
  totalCombinedSyp,
  totalStoreSyp,
  totalPosSyp,
  locale,
}: {
  points: DailySalesPoint[]
  totalCombinedSyp: number
  totalStoreSyp: number
  totalPosSyp: number
  locale: string
}) {
  const t = useTranslations("DashboardPage")
  const isAr = locale.startsWith("ar")
  const [view, setView] = React.useState<"bar" | "area">("bar")

  const buckets = React.useMemo(() => {
    const result: { label: string; range: string; syp: number }[] = []
    for (let i = 0; i < points.length; i += DAYS_PER_BAR) {
      const group = points.slice(i, i + DAYS_PER_BAR)
      result.push({
        label: group[0].label,
        range: `${group[0].label} – ${group[group.length - 1].label}`,
        syp: group.reduce((sum, p) => sum + p.syp, 0),
      })
    }
    return result
  }, [points])
  const best = Math.max(0, ...buckets.map((b) => b.syp))

  const axis = (
    <>
      <XAxis
        dataKey="label"
        tickLine={false}
        axisLine={false}
        tickMargin={8}
        minTickGap={16}
      />
      <YAxis hide domain={[0, "auto"]} />
      <ChartTooltip
        cursor={false}
        content={
          <ChartTooltipContent
            className="shadow-none"
            labelFormatter={(_, payload) =>
              payload?.[0]?.payload?.range ?? payload?.[0]?.payload?.label ?? ""
            }
            formatter={(value) => (
              <Money
                amount={Number(value ?? 0)}
                locale={locale}
                className="text-xs font-semibold"
              />
            )}
          />
        }
      />
    </>
  )

  return (
    <div className={cn(CARD, "flex h-full flex-col gap-4")}>
      <CardHeader
        icon={BarChart3Icon}
        title={t("SALES_30_DAYS_TITLE")}
        action={
          <div className="inline-flex rounded-full bg-muted/60 p-1">
            {(
              [
                ["bar", BarChart3Icon],
                ["area", TrendingUpIcon],
              ] as const
            ).map(([type, ViewIcon]) => (
              <button
                key={type}
                type="button"
                onClick={() => setView(type)}
                aria-label={type}
                aria-pressed={view === type}
                className={cn(
                  "inline-flex h-7 w-10 items-center justify-center rounded-full",
                  view === type
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                )}
              >
                <ViewIcon className="size-3.5" />
              </button>
            ))}
          </div>
        }
      />
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <Money
            amount={totalCombinedSyp}
            locale={locale}
            className="text-3xl font-semibold text-foreground"
          />
          <p className="text-[11px] text-muted-foreground">
            {t("SALES_30_DAYS_HINT")}
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5 text-[11px]">
          <span className="rounded-full bg-muted/60 px-2.5 py-1 text-muted-foreground">
            {isAr ? "الكاشير" : "POS"}:{" "}
            <Money
              amount={totalPosSyp}
              locale={locale}
              className="font-semibold text-foreground"
            />
          </span>
          <span className="rounded-full bg-muted/60 px-2.5 py-1 text-muted-foreground">
            {isAr ? "المتجر" : "Store"}:{" "}
            <Money
              amount={totalStoreSyp}
              locale={locale}
              className="font-semibold text-foreground"
            />
          </span>
        </div>
      </div>

      <ChartContainer
        config={CHART_CONFIG}
        className="mt-auto aspect-auto h-52 w-full text-primary"
      >
        {view === "bar" ? (
          <BarChart data={buckets}>
            <defs>
              <pattern
                id="salesStripes"
                width="6"
                height="6"
                patternUnits="userSpaceOnUse"
                patternTransform="rotate(45)"
              >
                <rect width="6" height="6" fill="currentColor" opacity="0.35" />
                <rect width="2" height="6" fill="currentColor" opacity="0.25" />
              </pattern>
            </defs>
            {axis}
            <Bar dataKey="syp" radius={999} maxBarSize={44}>
              {buckets.map((bucket) => (
                <Cell
                  key={bucket.label}
                  fill={
                    bucket.syp === best ? "currentColor" : "url(#salesStripes)"
                  }
                />
              ))}
            </Bar>
          </BarChart>
        ) : (
          <AreaChart data={points}>
            {axis}
            <Area
              dataKey="syp"
              type="monotone"
              fill="currentColor"
              fillOpacity={0.15}
              stroke="currentColor"
              strokeWidth={2}
            />
          </AreaChart>
        )}
      </ChartContainer>
    </div>
  )
}

function ExchangeRateCard({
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
  const [manualLastUpdated, setManualLastUpdated] = React.useState<
    string | null
  >(null)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const latestDay = points.at(-1)?.date
  const lastUpdated =
    manualLastUpdated ??
    (latestDay
      ? format.dateTime(new Date(latestDay), {
          dateStyle: "short",
          numberingSystem: "latn",
        })
      : null)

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

      const refreshed =
        "updated_at" in res && res.updated_at
          ? new Date(String(res.updated_at))
          : new Date()

      setManualLastUpdated(
        format.dateTime(
          Number.isNaN(refreshed.getTime()) ? new Date() : refreshed,
          { dateStyle: "short", timeStyle: "short", numberingSystem: "latn" }
        )
      )
      router.refresh()
    })
  }

  return (
    <div className={cn(CARD, "flex h-full flex-col gap-4")}>
      <CardHeader
        icon={BanknoteIcon}
        title={t("APPROVED_EXCHANGE_RATE_TITLE")}
        action={
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={isPending}
            aria-label={
              isPending
                ? t("EXCHANGE_RATE_REFRESHING")
                : t("EXCHANGE_RATE_REFRESH_BTN")
            }
            title={t("EXCHANGE_RATE_REFRESH_BTN")}
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-muted/60 hover:bg-muted"
          >
            <RefreshCwIcon
              className={cn("size-4", isPending && "animate-spin")}
            />
          </button>
        }
      />
      <div className="text-center">
        <div className="text-3xl font-semibold text-foreground">
          {latestStoreRate ? (
            <Money amount={latestStoreRate} locale={locale} />
          ) : (
            "—"
          )}
        </div>
        {lastUpdated && (
          <p className="text-[11px] text-muted-foreground">
            {t("LAST_UPDATED_LABEL")}: <bdi>{lastUpdated}</bdi>
          </p>
        )}
        {errorMessage && (
          <p className="text-[11px] text-destructive">{errorMessage}</p>
        )}
      </div>

      {points.length > 0 ? (
        <ChartContainer
          config={CHART_CONFIG}
          className="mt-auto aspect-auto h-28 w-full text-primary"
        >
          <AreaChart data={points}>
            <YAxis hide domain={["dataMin - 2", "dataMax + 2"]} />
            <ChartTooltip
              content={
                <ChartTooltipContent
                  className="shadow-none"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value) => (
                    <Money
                      amount={Number(value ?? 0)}
                      locale={locale}
                      className="text-xs font-semibold"
                    />
                  )}
                />
              }
            />
            <Area
              dataKey="storeRate"
              type="monotone"
              fill="currentColor"
              fillOpacity={0.12}
              stroke="currentColor"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      ) : (
        <div className="flex h-28 items-center justify-center rounded-2xl bg-muted/40 text-xs text-muted-foreground">
          {t("NO_EXCHANGE_RATE_HISTORY")}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-2 text-center">
        {(
          [
            [t("SELL_RATE_SERIES_LABEL"), latestRawSell],
            [t("BUY_RATE_SERIES_LABEL"), latestRawBuy],
          ] as const
        ).map(([label, rate]) => (
          <div key={label} className="rounded-2xl bg-muted/40 px-3 py-2">
            <dt className="text-[10px] text-muted-foreground">{label}</dt>
            <dd className="text-sm font-semibold text-foreground tabular-nums">
              <bdi>{rate ? rate.toLocaleString(NUMBER_LOCALE) : "—"}</bdi>
            </dd>
          </div>
        ))}
      </dl>
    </div>
  )
}

function TicketsCard({
  tickets,
  href,
  locale,
}: {
  tickets: SupportTicketsOverviewStats
  href: string
  locale: string
}) {
  const t = useTranslations("DashboardPage")
  const parts = [
    {
      label: t("TICKETS_OPEN_KPI"),
      value: tickets.open,
      stroke: "stroke-amber-500",
      dot: "bg-amber-500",
    },
    {
      label: t("TICKETS_ANSWERED_KPI"),
      value: tickets.answered,
      stroke: "stroke-blue-500",
      dot: "bg-blue-500",
    },
    {
      label: t("TICKETS_CLOSED_COUNT", { count: tickets.closed }),
      value: tickets.closed,
      stroke: "stroke-emerald-500",
      dot: "bg-emerald-500",
      countInLabel: true,
    },
  ]

  return (
    <div className={cn(CARD, "flex h-full flex-col gap-4")}>
      <CardHeader
        icon={LifeBuoyIcon}
        title={t("SUPPORT_TICKETS_CARD_TITLE")}
        action={
          <OpenLink
            href={href}
            label={t("SUPPORT_TICKETS_CARD_TITLE")}
            locale={locale}
          />
        }
      />
      <Donut
        className="mx-auto my-auto size-44"
        segments={parts.map((p) => ({ value: p.value, className: p.stroke }))}
      >
        <span className="text-3xl font-semibold text-foreground tabular-nums">
          {formatNumber(tickets.total)}
        </span>
      </Donut>
      <ul className="flex flex-wrap justify-center gap-2">
        {parts.map((part) => (
          <li
            key={part.label}
            className="inline-flex items-center gap-1.5 rounded-full bg-muted/60 px-2.5 py-1 text-[11px] text-foreground"
          >
            <span className={cn("size-1.5 rounded-full", part.dot)} />
            {part.label}
            {!part.countInLabel && (
              <bdi className="font-semibold">{formatNumber(part.value)}</bdi>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function Row({
  label,
  value,
  hint,
}: {
  label: string
  value: React.ReactNode
  hint?: React.ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-2.5">
      <div className="min-w-0">
        <div className="truncate text-xs text-foreground">{label}</div>
        {hint && (
          <div className="text-[11px] text-muted-foreground tabular-nums">
            {hint}
          </div>
        )}
      </div>
      <div className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
        {value}
      </div>
    </div>
  )
}

function CustomerAvatarCircle({
  name,
  avatarUrl,
}: {
  name: string
  avatarUrl: string | null
}) {
  return (
    <div className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-xs font-bold text-primary">
      {avatarUrl ? (
        <StorageImage
          src={avatarUrl}
          bucket="avatars"
          alt={name}
          nativeImg
          className="size-full object-cover"
        />
      ) : (
        <span aria-hidden="true">
          {name.trim().charAt(0).toUpperCase() || "?"}
        </span>
      )}
    </div>
  )
}

export function Overview({ data, locale }: OverviewProps) {
  const tOrders = useTranslations("OrdersManagement")
  const t = useTranslations("DashboardPage")
  const format = useFormatter()
  const isAr = locale.startsWith("ar")
  const ArrowIcon = isAr ? ArrowUpLeftIcon : ArrowUpRightIcon

  const { isAdmin, adminStats: stats } = data

  if (!isAdmin || !stats) {
    return null
  }

  const { pos } = stats
  const base = `/${locale}/dashboard`
  const lowStockCount = stats.lowStockItems.length

  const attention: {
    label: string
    count: number
    href: string
    AttentionIcon: Icon
    more?: boolean
  }[] = [
    {
      label: t("PENDING_ORDERS_KPI"),
      count: stats.pendingVerificationCount,
      href: `${base}/orders`,
      AttentionIcon: ClockIcon,
    },
    {
      label: isAr ? "إيصالات دفع منتظرة" : "Pending receipts",
      count: stats.pendingReceiptsCount,
      href: `${base}/orders`,
      AttentionIcon: ReceiptTextIcon,
    },
    {
      label: t("TICKETS_OPEN_KPI"),
      count: stats.supportTickets.open,
      href: `${base}/support`,
      AttentionIcon: LifeBuoyIcon,
    },
    {
      label: t("PENDING_REVIEWS_KPI"),
      count: stats.pendingReviewsCount,
      href: `${base}/reviews`,
      AttentionIcon: MessageSquareWarningIcon,
    },
    {
      label: t("LOW_STOCK_TITLE"),
      count: lowStockCount,
      href: "#low-stock",
      AttentionIcon: AlertTriangleIcon,
      more: lowStockCount >= LOW_STOCK_LIMIT,
    },
  ]

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {" "}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1 pb-2">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            {t("ADMIN_OVERVIEW_TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground">
            {t("ADMIN_OVERVIEW_DESC")}
          </p>
        </div>
        <Link
          href={`${base}/orders`}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-foreground px-5 text-xs font-medium text-background hover:opacity-90"
        >
          {t("MANAGE_ORDERS_CTA")}
          <ArrowIcon className="size-3.5" />
        </Link>
      </header>
      <nav
        aria-label={t("SECTION_ATTENTION_TITLE")}
        className="flex flex-wrap gap-2"
      >
        {attention.map(({ label, count, href, AttentionIcon, more }) => (
          <Link
            key={label}
            href={href}
            className="inline-flex h-10 items-center gap-2 rounded-full bg-background ps-4 pe-1.5 text-xs text-foreground hover:opacity-80"
          >
            <AttentionIcon className="size-4 text-muted-foreground" />
            {label}
            <bdi
              dir="ltr"
              className={cn(
                "flex h-7 min-w-7 items-center justify-center rounded-full px-2 font-semibold tabular-nums",
                count > 0
                  ? "bg-amber-500 text-white"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {formatNumber(count)}
              {more ? "+" : ""}
            </bdi>
          </Link>
        ))}
      </nav>
      <MotionStaggerGroup className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <MotionCard>
          <Highlight
            icon={DollarSignIcon}
            label={isAr ? "المبيعات المدمجة" : "Combined sales"}
            delta={
              <DeltaChip
                changePercent={stats.combinedSalesMonthly.changePercent}
              />
            }
            value={
              <Money
                amount={stats.combinedSalesMonthly.currentSyp}
                locale={locale}
              />
            }
            note={
              <>
                {t("PREVIOUS_MONTH_LABEL")}{" "}
                <Money
                  amount={stats.combinedSalesMonthly.previousSyp}
                  locale={locale}
                />
              </>
            }
            visual={
              <CompareBars
                previous={stats.combinedSalesMonthly.previousSyp}
                current={stats.combinedSalesMonthly.currentSyp}
              />
            }
          />
        </MotionCard>
        <MotionCard>
          <Highlight
            icon={TrendingUpIcon}
            label={isAr ? "الربح الإجمالي" : "Gross profit"}
            delta={
              <DeltaChip
                changePercent={stats.grossProfitMonthly.changePercent}
              />
            }
            value={
              <Money
                amount={stats.grossProfitMonthly.currentSyp}
                locale={locale}
              />
            }
            note={
              <>
                {isAr ? "30 يوم" : "30d"}:{" "}
                <Money
                  amount={stats.totalGrossProfit30DaysSyp}
                  locale={locale}
                />
              </>
            }
            visual={
              <CompareBars
                previous={stats.grossProfitMonthly.previousSyp}
                current={stats.grossProfitMonthly.currentSyp}
              />
            }
          />
        </MotionCard>
        <MotionCard>
          <Highlight
            icon={ShoppingBagIcon}
            label={t("ORDERS_CARD_TITLE")}
            delta={
              <DeltaChip changePercent={stats.ordersMonthly.changePercent} />
            }
            value={
              <AnimatedNumber
                value={stats.ordersMonthly.currentCount}
                locale={NUMBER_LOCALE}
              />
            }
            note={
              <>
                {t("PREVIOUS_MONTH_LABEL")}{" "}
                <bdi>{formatNumber(stats.ordersMonthly.previousCount)}</bdi>
              </>
            }
            visual={
              <CompareBars
                previous={stats.ordersMonthly.previousCount}
                current={stats.ordersMonthly.currentCount}
              />
            }
          />
        </MotionCard>
        <MotionCard>
          <Highlight
            icon={PercentIcon}
            label={t("PAID_ORDERS_30D_HINT")}
            value={<bdi dir="ltr">{stats.paidOrdersRatioPercent}%</bdi>}
            note={
              <>
                {t("AVG_ORDER_VALUE_LABEL")}{" "}
                <Money amount={stats.avgOrderValueSyp} locale={locale} />
              </>
            }
            visual={
              <Donut
                className="size-12"
                segments={[
                  {
                    value: stats.paidOrdersRatioPercent,
                    className: "stroke-primary",
                  },
                  {
                    value: 100 - stats.paidOrdersRatioPercent,
                    className: "stroke-muted",
                  },
                ]}
              />
            }
          />
        </MotionCard>
      </MotionStaggerGroup>
      <MotionStaggerGroup className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <MotionCard className="lg:col-span-3">
          <div className={cn(CARD, "flex h-full flex-col gap-3")}>
            <CardHeader
              icon={DollarSignIcon}
              title={isAr ? "مبيعات اليوم (كاشير + متجر)" : "Today sales"}
              action={
                <OpenLink
                  href={`/${locale}/pos`}
                  label={t("POS_TODAY_SALES_TITLE")}
                  locale={locale}
                />
              }
            />
            <div className="flex flex-1 flex-col justify-between gap-6 rounded-2xl bg-primary p-4 text-primary-foreground">
              <Badge
                variant="outline"
                className="w-fit rounded-full border-transparent bg-primary-foreground/15 text-[11px] text-primary-foreground"
              >
                {pos.isTodayShiftClosed
                  ? t("POS_SHIFT_CLOSED_TODAY")
                  : t("POS_SHIFT_OPEN_TODAY")}
              </Badge>
              <Money
                amount={stats.todayCombinedSalesSyp}
                locale={locale}
                className="text-3xl font-semibold"
              />
              <p className="text-[11px] opacity-80">
                {t("POS_TODAY_SALES_COUNT", { count: pos.todaySalesCount })}
              </p>
            </div>
            <dl className="space-y-1.5 rounded-2xl bg-muted/40 px-4 py-3 text-xs">
              {(
                [
                  [t("POS_TODAY_SALES_TITLE"), pos.todayNetSalesSyp],
                  [t("POS_TODAY_CASH_COLLECTED"), pos.todayCashCollectedSyp],
                  [t("POS_TODAY_CREDIT_CREATED"), pos.todayCreditCreatedSyp],
                  [t("POS_TODAY_REFUNDS_TITLE"), pos.todayCashRefundsSyp],
                ] as const
              ).map(([label, amount]) => (
                <div key={label} className="flex justify-between gap-2">
                  <dt className="truncate text-muted-foreground">{label}</dt>
                  <dd className="font-semibold text-foreground">
                    <Money amount={amount} locale={locale} />
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </MotionCard>
        <MotionCard className="min-w-0 lg:col-span-6">
          <SalesCard
            points={stats.salesLast30Days}
            totalCombinedSyp={stats.totalCombinedSales30DaysSyp}
            totalStoreSyp={stats.totalStoreSales30DaysSyp}
            totalPosSyp={stats.totalPosSales30DaysSyp}
            locale={locale}
          />
        </MotionCard>
        <MotionCard className="min-w-0 lg:col-span-3">
          <ExchangeRateCard
            points={stats.exchangeRateHistory30Days}
            latestStoreRate={stats.latestStoreRate}
            latestRawSell={stats.latestRawSell}
            latestRawBuy={stats.latestRawBuy}
            locale={locale}
          />
        </MotionCard>
      </MotionStaggerGroup>
      <MotionStaggerGroup className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <MotionCard className={cn(CARD, "min-w-0 lg:col-span-9")}>
          <CardHeader
            icon={ShoppingBagIcon}
            title={t("RECENT_STORE_ORDERS_TITLE")}
            action={
              <OpenLink
                href={`${base}/orders`}
                label={t("VIEW_ALL_LINK")}
                locale={locale}
              />
            }
          />
          {stats.recentStoreOrders.length > 0 ? (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-separate border-spacing-0 text-xs">
                <thead>
                  <tr className="text-[11px] text-muted-foreground">
                    {(
                      [
                        ["COL_CUSTOMER", ""],
                        ["COL_CITY", "hidden md:table-cell"],
                        ["COL_AMOUNT", ""],
                        ["COL_STATUS", ""],
                        ["COL_DATE", "hidden sm:table-cell"],
                      ] as const
                    ).map(([key, visibility]) => (
                      <th
                        key={key}
                        className={cn(
                          "bg-muted/35 px-3 py-2.5 text-start font-medium first:rounded-s-xl last:rounded-e-xl",
                          visibility
                        )}
                      >
                        {t(key)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="[&_td]:border-b [&_td]:border-border/50 [&_tr:last-child_td]:border-0">
                  {stats.recentStoreOrders.map((order) => {
                    const statusKey = order.status as OrderStatus

                    return (
                      <tr
                        key={order.id}
                        className="transition-colors hover:bg-muted/35"
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2.5">
                            <div className="hidden md:block">
                              <CustomerAvatarCircle
                                name={order.customer_full_name}
                                avatarUrl={order.customer_avatar}
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="max-w-24 truncate font-medium text-foreground sm:max-w-44">
                                {order.customer_full_name}
                              </div>
                              <div className="font-mono text-[10px] text-muted-foreground">
                                <bdi dir="ltr">#{order.order_number}</bdi>
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-3 py-2.5 whitespace-nowrap text-muted-foreground md:table-cell">
                          {order.city}
                        </td>
                        <td className="px-3 py-2.5">
                          <Money
                            amount={order.total_amount}
                            locale={locale}
                            className="font-semibold text-foreground"
                          />
                        </td>
                        <td className="px-3 py-2.5 whitespace-nowrap">
                          <Badge
                            variant="outline"
                            className={cn(
                              "rounded-full border-transparent text-[10px] font-medium",
                              ORDER_STATUS_STYLES[statusKey]
                            )}
                          >
                            {tOrders(`STATUS_${statusKey.toUpperCase()}`)}
                          </Badge>
                        </td>
                        <td className="hidden px-3 py-2.5 text-[11px] whitespace-nowrap text-muted-foreground tabular-nums sm:table-cell">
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
          ) : (
            <div className="mt-3 rounded-2xl bg-muted/40 px-4 py-10 text-center text-xs text-muted-foreground">
              {t("NO_STORE_ORDERS_YET")}
            </div>
          )}
        </MotionCard>
        <MotionCard className="lg:col-span-3">
          <TicketsCard
            tickets={stats.supportTickets}
            href={`${base}/support`}
            locale={locale}
          />
        </MotionCard>
      </MotionStaggerGroup>
      <MotionStaggerGroup className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        <MotionCard className={cn(CARD, "space-y-2")}>
          <CardHeader
            icon={FlameIcon}
            title={isAr ? "الأكثر مبيعاً" : "Top selling"}
          />
          {stats.topSellingItems.length > 0 ? (
            stats.topSellingItems.map((item) => (
              <Row
                key={item.key}
                label={item.name}
                hint={
                  <>
                    {isAr ? "الربح" : "Profit"}:{" "}
                    <Money amount={item.profit_syp} locale={locale} />
                  </>
                }
                value={
                  <bdi dir="ltr">
                    {formatNumber(item.quantity)}{" "}
                    <span className="text-[11px] font-normal text-muted-foreground">
                      {isAr ? "وحدة" : "pcs"}
                    </span>
                  </bdi>
                }
              />
            ))
          ) : (
            <p className="rounded-2xl bg-muted/40 px-4 py-4 text-center text-xs text-muted-foreground">
              {isAr ? "لا توجد مبيعات مسجلة بعد" : "No sales recorded yet"}
            </p>
          )}
        </MotionCard>

        <MotionCard className={cn(CARD, "space-y-2")}>
          <CardHeader
            icon={CalendarClockIcon}
            title={isAr ? "قريبة من انتهاء الصلاحية" : "Expiring soon"}
          />
          {stats.expiringSoonItems.length > 0 ? (
            stats.expiringSoonItems.map((item) => (
              <Row
                key={item.id}
                label={item.name}
                hint={item.expiration_date ?? ""}
                value={
                  <span
                    className={cn(
                      "text-xs",
                      item.days_remaining <= 7
                        ? "text-destructive"
                        : "text-amber-700 dark:text-amber-400"
                    )}
                  >
                    {item.days_remaining <= 0
                      ? isAr
                        ? "منتهي"
                        : "Expired"
                      : isAr
                        ? `${item.days_remaining} يوم`
                        : `${item.days_remaining}d`}
                  </span>
                }
              />
            ))
          ) : (
            <div className="flex items-center gap-2 rounded-2xl bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <CheckCircle2Icon className="size-4 text-emerald-500" />
              {isAr
                ? "لا توجد منتجات قريبة الانتهاء"
                : "No products expiring soon"}
            </div>
          )}
        </MotionCard>

        <MotionCard className={cn(CARD, "space-y-2")}>
          <CardHeader
            icon={ReceiptTextIcon}
            title={isAr ? "إيصالات الدفع المنتظرة" : "Pending receipts"}
            action={
              <OpenLink
                href={`${base}/orders`}
                label={isAr ? "إيصالات الدفع المنتظرة" : "Pending receipts"}
                locale={locale}
              />
            }
          />
          {stats.pendingReceiptOrders.length > 0 ? (
            stats.pendingReceiptOrders.map((order) => (
              <Row
                key={order.id}
                label={order.customer_name}
                hint={
                  <>
                    <bdi dir="ltr">#{order.order_number}</bdi>
                    {order.payment_method ? ` · ${order.payment_method}` : ""}
                  </>
                }
                value={<Money amount={order.total_amount} locale={locale} />}
              />
            ))
          ) : (
            <p className="rounded-2xl bg-muted/40 px-4 py-4 text-center text-xs text-muted-foreground">
              {isAr ? "لا توجد إيصالات منتظرة" : "No pending receipts"}
            </p>
          )}
        </MotionCard>
      </MotionStaggerGroup>
      <MotionStaggerGroup className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <MotionCard className={CARD}>
          <div id="low-stock" className="scroll-mt-24 space-y-2">
            <CardHeader icon={AlertTriangleIcon} title={t("LOW_STOCK_TITLE")} />
            {lowStockCount > 0 ? (
              stats.lowStockItems.map((item) => (
                <Row
                  key={item.id}
                  label={item.name}
                  value={
                    <span className="text-xs text-destructive">
                      {t("STOCK_LEFT", { count: item.stock_quantity })}
                    </span>
                  }
                />
              ))
            ) : (
              <div className="flex items-center gap-2 rounded-2xl bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
                <CheckCircle2Icon className="size-4 text-emerald-500" />
                {t("ALL_STOCK_HEALTHY")}
              </div>
            )}
          </div>
        </MotionCard>

        <MotionCard className={cn(CARD, "space-y-2")}>
          <CardHeader
            icon={WalletIcon}
            title={t("POS_OUTSTANDING_CREDIT_TITLE")}
          />
          <div className="py-2 text-3xl font-semibold text-foreground">
            <Money amount={pos.totalOutstandingCreditSyp} locale={locale} />
          </div>
          <Badge
            variant="outline"
            className="rounded-full border-transparent bg-muted/60 text-[11px]"
          >
            {t("POS_BLOCKED_PROFILES_COUNT", {
              count: pos.blockedCreditProfilesCount,
            })}
          </Badge>
          {pos.lastShiftDate && (
            <Row
              label={t("POS_SHIFT_CASH_DIFFERENCE")}
              hint={<bdi dir="ltr">{pos.lastShiftDate}</bdi>}
              value={
                pos.lastShiftCashDifferenceSyp === null ? (
                  "—"
                ) : (
                  <Money
                    amount={pos.lastShiftCashDifferenceSyp}
                    locale={locale}
                  />
                )
              }
            />
          )}
        </MotionCard>

        <MotionCard className={cn(CARD, "space-y-2")}>
          <CardHeader icon={InfoIcon} title={t("SECTION_GENERAL_TITLE")} />
          <Row
            label={t("ORDERS_CARD_TITLE")}
            hint={`${t("ACTIVE_IN_PIPELINE", {
              count: stats.activeOrdersCount,
            })} · ${t("CANCELLED_ORDERS_KPI")}: ${formatNumber(
              stats.cancelledOrdersCount
            )}`}
            value={formatNumber(stats.totalOrdersCount)}
          />
          <Row
            label={t("TOTAL_USERS_TITLE")}
            hint={t("REGISTERED_ACCOUNTS_HINT")}
            value={formatNumber(stats.totalUsersCount)}
          />
        </MotionCard>
      </MotionStaggerGroup>
    </div>
  )
}
