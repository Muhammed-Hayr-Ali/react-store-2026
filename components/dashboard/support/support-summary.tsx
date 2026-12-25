/**
 * @file components/dashboard/support/support-summary.tsx
 * @role Dashboard support tickets summary cards with color legend and localization support.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  HeadsetIcon,
  ClockIcon,
  CheckCircle2Icon,
} from "lucide-react"
import { AnimatedNumber } from "@/components/shared/animated-number"

interface SupportSummaryProps {
  totalCount: number
  openCount: number
  answeredCount: number
  closedCount: number
}

export function SupportSummary({
  totalCount,
  openCount,
  answeredCount,
  closedCount,
}: SupportSummaryProps) {
  const t = useTranslations("SupportManagement")

  return (
    <div className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-3">
      {/* 1. إجمالي التذاكر */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("TOTAL_COUNT")}
            </p>
            <p className="text-base font-bold tabular-nums text-foreground sm:text-xl">
              <AnimatedNumber value={totalCount} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground sm:size-8">
            <HeadsetIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-muted-foreground/60" />
          <span>{t("TOTAL_TICKETS_LEGEND")}</span>
        </div>
      </div>

      {/* 2. بانتظار الرد (Open) */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("OPEN_COUNT")}
            </p>
            <p className="text-base font-bold tabular-nums text-amber-600 sm:text-xl dark:text-amber-400">
              <AnimatedNumber value={openCount} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-amber-600 sm:size-8 dark:text-amber-400">
            <ClockIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-amber-500" />
          <span>{t("STATUS_LEGEND_OPEN")}</span>
        </div>
      </div>

      {/* 3. تم الرد / مغلقة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {t("ANSWERED_COUNT")}
            </p>
            <p className="text-base font-bold tabular-nums text-emerald-600 sm:text-xl dark:text-emerald-400">
              <AnimatedNumber value={answeredCount} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-600 sm:size-8 dark:text-emerald-400">
            <CheckCircle2Icon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span>
            {t("STATUS_LEGEND_ANSWERED_CLOSED", { closed: closedCount })}
          </span>
        </div>
      </div>
    </div>
  )
}