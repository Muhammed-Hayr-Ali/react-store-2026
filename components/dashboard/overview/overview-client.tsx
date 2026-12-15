"use client"

/**
 * @file components/dashboard/overview/overview-client.tsx
 * @role Client view rendering User & Admin dashboard KPI cards, dual-currency 30-day sales chart, recent orders, stock alerts, and Motion animations.
 */

import * as React from "react"
import Link from "next/link"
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
  ArrowUpLeftIcon,
  ArrowUpRightIcon,
  BarChart3Icon,
  CheckCircle2Icon,
  ClockIcon,
  HeartIcon,
  MapPinIcon,
  MessageSquareWarningIcon,
  PackageIcon,
  TrendingUpIcon,
  TruckIcon,
} from "lucide-react"

import type {
  DailySalesPoint,
  DashboardOverviewData,
} from "@/lib/actions/dashboard/types"
import type { OrderStatus } from "@/lib/actions/orders"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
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

interface OverviewClientProps {
  data: DashboardOverviewData
  locale: string
}

function Sales30DaysChart({
  points,
  totalUsd,
  totalSyp,
  locale,
}: {
  points: DailySalesPoint[]
  totalUsd: number
  totalSyp: number
  locale: string
}) {
  const t = useTranslations("DashboardPage")
  const [chartType, setChartType] = React.useState<"bar" | "area">("bar")

  const chartConfig = React.useMemo<ChartConfig>(
    () => ({
      usd: {
        label: "USD ($)",
        color: "var(--chart-1, #10b981)",
      },
      syp: {
        label: locale === "ar" ? "ل.س (SYP)" : "SYP",
        color: "var(--chart-2, hsl(var(--primary)))",
      },
    }),
    [locale]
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
                style={{ backgroundColor: "var(--color-usd)" }}
              />
              <bdi className="text-lg font-bold text-foreground">
                {formatOrderAmount(totalUsd, "USD", locale)}
              </bdi>
            </div>

            <span className="text-border">|</span>

            <div className="flex items-center gap-1.5">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: "var(--color-syp)" }}
              />
              <bdi className="text-lg font-bold text-foreground">
                {formatOrderAmount(totalSyp, "SYP", locale)}
              </bdi>
            </div>
          </div>

          <p className="text-[11px] text-muted-foreground">
            {t("SALES_30_DAYS_HINT")}
          </p>
        </div>

        {/* مبدّل عرض المخطط: أعمدة مزدوجة أو منحنيين */}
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

      <ChartContainer config={chartConfig} className="h-40 w-full">
        {chartType === "bar" ? (
          <BarChart
            data={points}
            margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
            barGap={2}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={6}
            />
            <YAxis yAxisId="usd" hide domain={[0, "auto"]} />
            <YAxis yAxisId="syp" hide domain={[0, "auto"]} />
            <ChartTooltip
              cursor={{ fill: "hsl(var(--muted) / 0.45)" }}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value, name) => {
                    const code = name === "usd" ? "USD" : "SYP"
                    return (
                      <bdi className="font-sans text-xs font-semibold text-foreground tabular-nums">
                        {formatOrderAmount(Number(value ?? 0), code, locale)}
                      </bdi>
                    )
                  }}
                />
              }
            />
            <Bar
              yAxisId="usd"
              dataKey="usd"
              fill="var(--color-usd)"
              radius={[3, 3, 0, 0]}
            />
            <Bar
              yAxisId="syp"
              dataKey="syp"
              fill="var(--color-syp)"
              radius={[3, 3, 0, 0]}
            />
          </BarChart>
        ) : (
          <AreaChart
            data={points}
            margin={{ top: 8, right: 6, left: 6, bottom: 0 }}
          >
            <defs>
              <linearGradient id="fillUsd30d" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="var(--color-usd)"
                  stopOpacity={0.28}
                />
                <stop
                  offset="95%"
                  stopColor="var(--color-usd)"
                  stopOpacity={0.02}
                />
              </linearGradient>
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
            <YAxis yAxisId="usd" hide domain={[0, "auto"]} />
            <YAxis yAxisId="syp" hide domain={[0, "auto"]} />
            <ChartTooltip
              cursor={false}
              content={
                <ChartTooltipContent
                  indicator="dot"
                  labelFormatter={(_, payload) =>
                    payload?.[0]?.payload?.label ?? ""
                  }
                  formatter={(value, name) => {
                    const code = name === "usd" ? "USD" : "SYP"
                    return (
                      <bdi className="font-sans text-xs font-semibold text-foreground tabular-nums">
                        {formatOrderAmount(Number(value ?? 0), code, locale)}
                      </bdi>
                    )
                  }}
                />
              }
            />
            <Area
              yAxisId="usd"
              dataKey="usd"
              type="monotone"
              fill="url(#fillUsd30d)"
              stroke="var(--color-usd)"
              strokeWidth={2}
            />
            <Area
              yAxisId="syp"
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

export function OverviewClient({ data, locale }: OverviewClientProps) {
  const tOrders = useTranslations("OrdersManagement")
  const t = useTranslations("DashboardPage")
  const format = useFormatter()
  const ArrowIcon = locale === "ar" ? ArrowUpLeftIcon : ArrowUpRightIcon

  const { isAdmin, userStats, adminStats } = data

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-2 py-4 md:px-4 md:py-6">
      {/* ===================================================================
          1. قسم الإدارة (يظهر للمدير / المشرفين)
         =================================================================== */}
      {isAdmin && adminStats && (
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

          {/* مخطط المبيعات خلال 30 يوماً + بطاقتان أصغر فوق بعضهما */}
          <MotionStaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <MotionCard className="lg:col-span-8">
              <Sales30DaysChart
                points={adminStats.salesLast30Days}
                totalUsd={adminStats.totalSales30DaysUsd}
                totalSyp={adminStats.totalSales30DaysSyp}
                locale={locale}
              />
            </MotionCard>

            <div className="flex flex-col gap-4 lg:col-span-4">
              {/* 1. بانتظار التأكيد */}
              <MotionCard interactive className="flex-1">
                <Link
                  href={`/${locale}/dashboard/orders`}
                  className="group flex h-full flex-col justify-between gap-2 rounded-xl border border-border bg-card p-3.5 shadow-xs transition-colors hover:border-amber-500/40"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      {t("PENDING_ORDERS_KPI")}
                    </span>
                    <div className="flex size-7 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                      <ClockIcon className="size-3.5" />
                    </div>
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-xl font-bold text-foreground tabular-nums">
                      <AnimatedNumber
                        value={adminStats.pendingVerificationCount}
                        locale={locale}
                      />
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {t("ACTIVE_IN_PIPELINE", {
                        count: adminStats.activeOrdersCount,
                      })}
                    </span>
                  </div>
                </Link>
              </MotionCard>

              {/* 2. التعليقات بحاجة للمراجعة */}
              <MotionCard interactive className="flex-1">
                <Link
                  href={`/${locale}/dashboard/reviews`}
                  className="group flex h-full flex-col justify-between gap-2 rounded-xl border border-border bg-card p-3.5 shadow-xs transition-colors hover:border-primary/40"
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
                    <span className="text-xl font-bold text-foreground tabular-nums">
                      <AnimatedNumber
                        value={adminStats.pendingReviewsCount}
                        locale={locale}
                      />
                    </span>
                    <span className="text-[11px] text-muted-foreground">
                      {t("AWAITING_MODERATION_HINT")}
                    </span>
                  </div>
                </Link>
              </MotionCard>
            </div>
          </MotionStaggerGroup>

          {/* شبكة: أحدث طلبات المتجر + تنبيهات المخزون وأسعار الصرف */}
          <MotionStaggerGroup className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <MotionCard className="flex flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs lg:col-span-2">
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
                <div className="divide-y divide-border/60">
                  {adminStats.recentStoreOrders.map((order) => (
                    <div
                      key={order.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span
                          dir="ltr"
                          className="font-mono font-semibold text-foreground"
                        >
                          #{order.order_number}
                        </span>
                        <span className="truncate text-muted-foreground">
                          {order.customer_name} • {order.city}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <Badge
                          variant="outline"
                          className={`rounded-full px-2 py-0 text-[10px] font-medium ${
                            ORDER_STATUS_STYLES[order.status as OrderStatus] ??
                            ""
                          }`}
                        >
                          {tOrders(`STATUS_${order.status.toUpperCase()}`)}
                        </Badge>
                        <bdi className="font-semibold text-foreground tabular-nums">
                          {formatOrderAmount(
                            order.total_amount,
                            order.currency_code,
                            locale
                          )}
                        </bdi>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="flex flex-1 items-center justify-center py-10 text-xs text-muted-foreground">
                  {t("NO_STORE_ORDERS_YET")}
                </div>
              )}
            </MotionCard>

            <MotionCard className="space-y-4">
              {/* تنبيهات المخزون */}
              <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                <div className="mb-3 flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                    <AlertTriangleIcon className="size-4 text-amber-500" />
                    <span>{t("LOW_STOCK_TITLE")}</span>
                  </div>
                  <Badge
                    variant="secondary"
                    className="text-[10px] tabular-nums"
                  >
                    {adminStats.lowStockItems.length}
                  </Badge>
                </div>

                {adminStats.lowStockItems.length > 0 ? (
                  <ul className="divide-y divide-border/50 text-xs">
                    {adminStats.lowStockItems.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-2 py-2"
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
                  <div className="flex items-center gap-2 py-4 text-xs text-muted-foreground">
                    <CheckCircle2Icon className="size-4 text-emerald-500" />
                    <span>{t("ALL_STOCK_HEALTHY")}</span>
                  </div>
                )}
              </div>

              {/* أسعار الصرف المعتمدة */}
              {adminStats.latestExchangeRates.length > 0 && (
                <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
                  <h3 className="mb-2.5 text-xs font-semibold text-foreground">
                    {t("EXCHANGE_RATES_TITLE")}
                  </h3>
                  <div className="space-y-2 text-xs">
                    {adminStats.latestExchangeRates.map((rate) => (
                      <div
                        key={rate.currency_code}
                        className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-1.5"
                      >
                        <span className="font-mono font-semibold">
                          1 {rate.currency_code}
                        </span>
                        <span className="font-semibold text-foreground tabular-nums">
                          {(rate.store_rate ?? rate.raw_sell).toLocaleString(
                            locale
                          )}{" "}
                          SYP
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </MotionCard>
          </MotionStaggerGroup>
        </section>
      )}

      {/* ===================================================================
          2. قسم نظرة عامة لحساب المستخدم
         =================================================================== */}
      <section className="space-y-4">
        <div className="border-b border-border/40 pb-3">
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            {t("USER_OVERVIEW_TITLE")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("USER_OVERVIEW_DESC")}
          </p>
        </div>

        <MotionStaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("TOTAL_ORDERS")}
              </span>
              <PackageIcon className="size-4 text-primary" />
            </div>
            <span className="text-2xl font-bold text-foreground tabular-nums">
              <AnimatedNumber value={userStats.totalOrders} locale={locale} />
            </span>
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("ACTIVE_DELIVERIES")}
              </span>
              <TruckIcon className="size-4 text-blue-500" />
            </div>
            <span className="text-2xl font-bold text-foreground tabular-nums">
              <AnimatedNumber
                value={userStats.activeDeliveries}
                locale={locale}
              />
            </span>
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("SAVED_ADDRESSES")}
              </span>
              <MapPinIcon className="size-4 text-emerald-500" />
            </div>
            <span className="text-2xl font-bold text-foreground tabular-nums">
              <AnimatedNumber
                value={userStats.savedAddresses}
                locale={locale}
              />
            </span>
          </MotionCard>

          <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-muted-foreground">
                {t("WISHLIST_ITEMS")}
              </span>
              <HeartIcon className="size-4 text-rose-500" />
            </div>
            <span className="text-2xl font-bold text-foreground tabular-nums">
              <AnimatedNumber value={userStats.wishlistCount} locale={locale} />
            </span>
          </MotionCard>
        </MotionStaggerGroup>

        <MotionStaggerGroup>
          <MotionCard className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">
                {t("RECENT_ACTIVITIES")}
              </h3>
              <Link
                href={`/${locale}/account/orders`}
                className="text-xs font-medium text-primary hover:underline"
              >
                {t("VIEW_ALL_LINK")}
              </Link>
            </div>

            {userStats.recentOrders.length > 0 ? (
              <div className="divide-y divide-border/60">
                {userStats.recentOrders.map((order) => (
                  <div
                    key={order.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span
                        dir="ltr"
                        className="font-mono font-semibold text-foreground"
                      >
                        #{order.order_number}
                      </span>
                      <span className="text-muted-foreground">
                        {format.dateTime(new Date(order.created_at), {
                          dateStyle: "medium",
                          timeStyle: "short",
                        })}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2 py-0 text-[10px] font-medium ${
                          ORDER_STATUS_STYLES[order.status as OrderStatus] ?? ""
                        }`}
                      >
                        {tOrders(`STATUS_${order.status.toUpperCase()}`)}
                      </Badge>
                      <bdi className="font-semibold text-foreground tabular-nums">
                        {formatOrderAmount(
                          order.total_amount,
                          order.currency_code,
                          locale
                        )}
                      </bdi>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex min-h-32 items-center justify-center text-xs text-muted-foreground">
                {t("NO_USER_ORDERS_YET")}
              </div>
            )}
          </MotionCard>
        </MotionStaggerGroup>
      </section>
    </div>
  )
}
