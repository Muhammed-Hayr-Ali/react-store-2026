"use client"

/**
 * @file components/dashboard/promo-banners/promo-banners-summary.tsx
 * @role Dashboard promo banners summary component with visual status legend and localization support.
 * @inputs summary, totalLabel, activeLabel, scheduledLabel, expiredLabel, inactiveLabel
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  MegaphoneIcon,
  CircleCheckIcon,
  ClockIcon,
  HistoryIcon,
  CircleAlertIcon,
} from "lucide-react"

import { AnimatedNumber } from "@/components/shared/animated-number"
import type { PromoBannersSummary } from "@/lib/actions/promo-banners/queries/get-promo-banners-summary"

interface PromoBannersSummaryProps {
  summary: PromoBannersSummary
  totalLabel: string
  activeLabel: string
  scheduledLabel: string
  expiredLabel: string
  inactiveLabel: string
}

export function PromoBannersSummary({
  summary,
  totalLabel,
  activeLabel,
  scheduledLabel,
  expiredLabel,
  inactiveLabel,
}: PromoBannersSummaryProps) {
  const t = useTranslations("PromoBannersManagement")

  return (
    <div className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {/* 1. إجمالي البنرات */}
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
            <MegaphoneIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-muted-foreground/60" />
          <span className="truncate">{t("TOTAL_BANNERS_LEGEND")}</span>
        </div>
      </div>

      {/* 2. البنرات النشطة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {activeLabel}
            </p>
            <p className="text-base font-bold text-emerald-600 tabular-nums sm:text-xl dark:text-emerald-400">
              <AnimatedNumber value={summary.active} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-emerald-600 sm:size-8 dark:text-emerald-400">
            <CircleCheckIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-emerald-500" />
          <span className="truncate">{t("STATUS_LEGEND_ACTIVE")}</span>
        </div>
      </div>

      {/* 3. البنرات المجدولة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {scheduledLabel}
            </p>
            <p className="text-base font-bold text-amber-600 tabular-nums sm:text-xl dark:text-amber-400">
              <AnimatedNumber value={summary.scheduled} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-amber-600 sm:size-8 dark:text-amber-400">
            <ClockIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-amber-500" />
          <span className="truncate">{t("STATUS_LEGEND_SCHEDULED")}</span>
        </div>
      </div>

      {/* 4. البنرات المنتهية */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {expiredLabel}
            </p>
            <p className="text-base font-bold text-amber-600 tabular-nums sm:text-xl dark:text-amber-400">
              <AnimatedNumber value={summary.expired} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-amber-600 sm:size-8 dark:text-amber-400">
            <HistoryIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-amber-500" />
          <span className="truncate">{t("STATUS_LEGEND_EXPIRED")}</span>
        </div>
      </div>

      {/* 5. البنرات غير النشطة */}
      <div className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3">
        <div className="flex items-center justify-between">
          <div className="min-w-0 space-y-0.5 sm:space-y-1">
            <p className="truncate text-[10px] text-muted-foreground sm:text-xs">
              {inactiveLabel}
            </p>
            <p className="text-base font-bold text-destructive tabular-nums sm:text-xl">
              <AnimatedNumber value={summary.inactive} />
            </p>
          </div>
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-destructive sm:size-8">
            <CircleAlertIcon className="size-3.5 sm:size-4" />
          </span>
        </div>
        <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2 text-[10px] text-muted-foreground">
          <span className="size-2 rounded-full bg-destructive" />
          <span className="truncate">{t("STATUS_LEGEND_INACTIVE")}</span>
        </div>
      </div>
    </div>
  )
}