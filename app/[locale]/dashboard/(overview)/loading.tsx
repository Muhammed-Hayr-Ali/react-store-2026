/**
 * @file app/[locale]/dashboard/loading.tsx
 * @role Loading skeleton mirroring the Overview soft grey canvas, header,
 *       attention chips, highlight KPIs, POS/chart/rate row, orders/tickets
 *       row, and bottom summary grids.
 */

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const CARD = "rounded-3xl bg-background p-5"
const ICON_CIRCLE = "size-8 shrink-0 rounded-full bg-muted/60"

function CardHeaderSkeleton({ action = false }: { action?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-border/50 pb-3">
      <div className="flex min-h-9 min-w-0 items-center gap-2.5">
        <Skeleton className={ICON_CIRCLE} />
        <Skeleton className="h-4 w-32 rounded-full" />
      </div>
      {action && <Skeleton className="size-9 shrink-0 rounded-full" />}
    </div>
  )
}

function HighlightSkeleton({ donut = false }: { donut?: boolean }) {
  return (
    <div className={cn(CARD, "flex h-full min-h-36 flex-col justify-between gap-4")}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Skeleton className={ICON_CIRCLE} />
        <Skeleton className="h-3.5 w-24 rounded-full" />
        <Skeleton className="h-4 w-12 rounded-full" />
      </div>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0 space-y-1.5">
          <Skeleton className="h-7 w-28 rounded-full" />
          <Skeleton className="h-3 w-32 rounded-full" />
        </div>
        {donut ? (
          <Skeleton className="hidden size-12 shrink-0 rounded-full sm:block" />
        ) : (
          <div className="hidden h-10 items-end gap-1.5 sm:flex">
            <Skeleton className="h-5 w-3 rounded-full" />
            <Skeleton className="h-10 w-3 rounded-full" />
          </div>
        )}
      </div>
    </div>
  )
}

function RowSkeleton() {
  return (
    <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-2.5">
      <div className="min-w-0 space-y-1">
        <Skeleton className="h-3.5 w-32 rounded-full" />
        <Skeleton className="h-2.5 w-20 rounded-full" />
      </div>
      <Skeleton className="h-4 w-16 shrink-0 rounded-full" />
    </div>
  )
}

export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4"
    >
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-3 px-1 pb-2">
        <div className="space-y-1.5">
          <Skeleton className="h-8 w-48 rounded-full bg-background" />
          <Skeleton className="h-3.5 w-72 rounded-full bg-background/80" />
        </div>
        <Skeleton className="h-10 w-36 rounded-full bg-background" />
      </header>

      {/* Attention chips */}
      <nav aria-hidden="true" className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }, (_, index) => (
          <Skeleton
            key={index}
            className="h-10 w-36 rounded-full bg-background"
          />
        ))}
      </nav>

      {/* Highlight KPIs */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <HighlightSkeleton />
        <HighlightSkeleton />
        <HighlightSkeleton />
        <HighlightSkeleton donut />
      </div>

      {/* POS hero + 30-day sales + Exchange rate */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <div className={cn(CARD, "flex h-full flex-col gap-3")}>
            <CardHeaderSkeleton action />
            <div className="flex flex-1 flex-col justify-between gap-6 rounded-2xl bg-primary/15 p-4">
              <Skeleton className="h-5 w-24 rounded-full bg-primary/20" />
              <Skeleton className="h-9 w-36 rounded-full bg-primary/25" />
              <Skeleton className="h-3 w-28 rounded-full bg-primary/20" />
            </div>
            <div className="space-y-2 rounded-2xl bg-muted/40 px-4 py-3">
              {Array.from({ length: 4 }, (_, index) => (
                <div key={index} className="flex items-center justify-between gap-2">
                  <Skeleton className="h-3 w-24 rounded-full" />
                  <Skeleton className="h-3 w-16 rounded-full" />
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="min-w-0 lg:col-span-6">
          <div className={cn(CARD, "flex h-full flex-col gap-4")}>
            <CardHeaderSkeleton />
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div className="space-y-1.5">
                <Skeleton className="h-9 w-44 rounded-full" />
                <Skeleton className="h-3 w-36 rounded-full" />
              </div>
              <div className="flex gap-1.5">
                <Skeleton className="h-7 w-24 rounded-full" />
                <Skeleton className="h-7 w-24 rounded-full" />
              </div>
            </div>
            <Skeleton className="mt-auto h-52 w-full rounded-2xl" />
          </div>
        </div>

        <div className="min-w-0 lg:col-span-3">
          <div className={cn(CARD, "flex h-full flex-col gap-4")}>
            <CardHeaderSkeleton action />
            <div className="flex flex-col items-center gap-1.5">
              <Skeleton className="h-9 w-32 rounded-full" />
              <Skeleton className="h-3 w-28 rounded-full" />
            </div>
            <Skeleton className="mt-auto h-28 w-full rounded-2xl" />
            <div className="grid grid-cols-2 gap-2">
              <Skeleton className="h-14 rounded-2xl" />
              <Skeleton className="h-14 rounded-2xl" />
            </div>
          </div>
        </div>
      </div>

      {/* Recent orders + Support tickets */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className={cn(CARD, "min-w-0 space-y-3 lg:col-span-9")}>
          <CardHeaderSkeleton action />
          <Skeleton className="h-10 w-full rounded-xl" />
          <div className="space-y-2">
            {Array.from({ length: 5 }, (_, index) => (
              <div
                key={index}
                className="flex items-center justify-between gap-3 rounded-2xl bg-muted/30 px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <Skeleton className="hidden size-8 rounded-full md:block" />
                  <div className="space-y-1">
                    <Skeleton className="h-3.5 w-32 rounded-full" />
                    <Skeleton className="h-2.5 w-20 rounded-full" />
                  </div>
                </div>
                <Skeleton className="h-4 w-20 rounded-full" />
                <Skeleton className="h-6 w-20 rounded-full" />
                <Skeleton className="hidden h-3.5 w-20 rounded-full sm:block" />
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className={cn(CARD, "flex h-full flex-col gap-4")}>
            <CardHeaderSkeleton action />
            <Skeleton className="mx-auto my-auto size-44 rounded-full" />
            <div className="flex flex-wrap justify-center gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-20 rounded-full" />
            </div>
          </div>
        </div>
      </div>

      {/* Top selling + Expiring soon + Pending receipts */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className={cn(CARD, "space-y-2")}>
            <CardHeaderSkeleton action={index === 2} />
            <RowSkeleton />
            <RowSkeleton />
            <RowSkeleton />
          </div>
        ))}
      </div>

      {/* Low stock + Outstanding credit + General */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <div className={cn(CARD, "space-y-2")}>
          <CardHeaderSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </div>

        <div className={cn(CARD, "space-y-2")}>
          <CardHeaderSkeleton />
          <div className="py-2">
            <Skeleton className="h-9 w-40 rounded-full" />
          </div>
          <Skeleton className="h-6 w-36 rounded-full" />
          <RowSkeleton />
        </div>

        <div className={cn(CARD, "space-y-2")}>
          <CardHeaderSkeleton />
          <RowSkeleton />
          <RowSkeleton />
        </div>
      </div>
    </div>
  )
}