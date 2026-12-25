"use client"

/**
 * @file components/dashboard/orders/orders-summary.tsx
 * @role Dashboard orders summary component with visual status legend and localization support.
 * @inputs summary, totalLabel, pendingLabel, activeLabel, deliveredLabel
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  ShoppingBagIcon,
  ClockIcon,
  TruckIcon,
  CheckCircle2Icon,
} from "lucide-react"

import { AnimatedNumber } from "@/components/shared/animated-number"
import type { OrdersSummary } from "@/lib/actions/orders/queries/get-orders-summary"

interface OrdersSummaryProps {
  summary: OrdersSummary
  totalLabel: string
  pendingLabel: string
  activeLabel: string
  deliveredLabel: string
}

export function OrdersSummary({
  summary,
  totalLabel,
  pendingLabel,
  activeLabel,
  deliveredLabel,
}: OrdersSummaryProps) {
  const t = useTranslations("OrdersManagement")

  return (
    <div className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {/* 1. إجمالي الطلبات */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {totalLabel}
            </p>
            <p className="text-base font-bold text-foreground tabular-nums sm:text-xl">
              <AnimatedNumber value={summary.total} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground sm:size-8">
            <ShoppingBagIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-muted-foreground/60" />
          <span>{t("TOTAL_ORDERS_LEGEND")}</span>
        </div>
      </div>

      {/* 2. الطلبات قيد الانتظار */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {pendingLabel}
            </p>
            <p className="text-base font-bold text-amber-600 tabular-nums sm:text-xl dark:text-amber-400">
              <AnimatedNumber value={summary.pending} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-amber-600 sm:size-8 dark:text-amber-400">
            <ClockIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-amber-500" />
          <span>{t("STATUS_LEGEND_PENDING")}</span>
        </div>
      </div>

      {/* 3. الطلبات النشطة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {activeLabel}
            </p>
            <p className="text-base font-bold text-blue-600 tabular-nums sm:text-xl dark:text-blue-400">
              <AnimatedNumber value={summary.active} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-blue-600 sm:size-8 dark:text-blue-400">
            <TruckIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-blue-500" />
          <span>{t("STATUS_LEGEND_ACTIVE")}</span>
        </div>
      </div>

      {/* 4. الطلبات المسلّمة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {deliveredLabel}
            </p>
            <p className="text-base font-bold text-emerald-600 tabular-nums sm:text-xl dark:text-emerald-400">
              <AnimatedNumber value={summary.delivered} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-600 sm:size-8 dark:text-emerald-400">
            <CheckCircle2Icon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span>{t("STATUS_LEGEND_DELIVERED")}</span>
        </div>
      </div>
    </div>
  )
}
