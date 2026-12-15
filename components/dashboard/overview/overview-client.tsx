"use client"

/**
 * @file components/dashboard/overview/overview-client.tsx
 * @role Client view rendering User & Admin dashboard KPI cards, recent orders, stock alerts, and Motion animations.
 */

import Link from "next/link"
import { useFormatter, useTranslations } from "next-intl"
import {
  AlertTriangleIcon,
  ArrowUpLeftIcon,
  ArrowUpRightIcon,
  BanknoteIcon,
  CheckCircle2Icon,
  ClockIcon,
  HeartIcon,
  MapPinIcon,
  PackageIcon,
  ShoppingBagIcon,
  TruckIcon,
  UsersIcon,
} from "lucide-react"

import type { DashboardOverviewData } from "@/lib/actions/dashboard/types"
import type { OrderStatus } from "@/lib/actions/orders"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  AnimatedNumber,
  MotionCard,
  MotionStaggerGroup,
} from "@/components/dashboard/dashboard-motion"

interface OverviewClientProps {
  data: DashboardOverviewData
  locale: string
}

export function OverviewClient({ data, locale }: OverviewClientProps) {
  const t = useTranslations("DashboardPage")
  const tOrders = useTranslations("OrdersManagement")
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

          <MotionStaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* إجمالي المبيعات المدفوعة */}
            <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("TOTAL_REVENUE")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <BanknoteIcon className="size-4" />
                </div>
              </div>
              <div className="space-y-1">
                {Object.keys(adminStats.revenueByCurrency).length > 0 ? (
                  Object.entries(adminStats.revenueByCurrency).map(
                    ([currency, amount]) => (
                      <div
                        key={currency}
                        className="text-xl font-bold text-foreground tabular-nums"
                      >
                        <bdi>{formatOrderAmount(amount, currency, locale)}</bdi>
                      </div>
                    )
                  )
                ) : (
                  <span className="text-2xl font-bold text-foreground">0</span>
                )}
                <p className="text-[11px] text-muted-foreground">
                  {t("PAID_ORDERS_ONLY_HINT")}
                </p>
              </div>
            </MotionCard>

            {/* طلبات بانتظار التأكيد */}
            <MotionCard interactive>
              <Link
                href={`/${locale}/dashboard/orders`}
                className="group flex h-full flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-amber-500/40"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">
                    {t("PENDING_ORDERS_KPI")}
                  </span>
                  <div className="flex size-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400">
                    <ClockIcon className="size-4" />
                  </div>
                </div>
                <div>
                  <span className="text-2xl font-bold text-foreground tabular-nums">
                    <AnimatedNumber
                      value={adminStats.pendingVerificationCount}
                      locale={locale}
                    />
                  </span>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {t("ACTIVE_IN_PIPELINE", {
                      count: adminStats.activeOrdersCount,
                    })}
                  </p>
                </div>
              </Link>
            </MotionCard>

            {/* إجمالي طلبات المتجر */}
            <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("STORE_ORDERS")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShoppingBagIcon className="size-4" />
                </div>
              </div>
              <div>
                <span className="text-2xl font-bold text-foreground tabular-nums">
                  <AnimatedNumber
                    value={adminStats.totalOrders}
                    locale={locale}
                  />
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {t("PENDING_REVIEWS_HINT", {
                    count: adminStats.pendingReviewsCount,
                  })}
                </p>
              </div>
            </MotionCard>

            {/* العملاء النشطون */}
            <MotionCard className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("ACTIVE_CUSTOMERS")}
                </span>
                <div className="flex size-8 items-center justify-center rounded-lg bg-sky-500/10 text-sky-600 dark:text-sky-400">
                  <UsersIcon className="size-4" />
                </div>
              </div>
              <div>
                <span className="text-2xl font-bold text-foreground tabular-nums">
                  <AnimatedNumber
                    value={adminStats.activeCustomers}
                    locale={locale}
                  />
                </span>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  {t("VERIFIED_ACCOUNTS_HINT")}
                </p>
              </div>
            </MotionCard>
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
