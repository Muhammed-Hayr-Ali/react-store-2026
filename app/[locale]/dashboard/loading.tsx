/**
 * @file app/[locale]/dashboard/loading.tsx
 * @description Loading skeleton mirroring DashboardOrdersPage header, filter toolbar, table, and pagination.
 */

import { Skeleton } from "@/components/ui/skeleton"

export default function OrdersLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading orders"
      className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6"
    >
      {/* Header matching page.tsx */}
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="h-7 w-40" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
      </div>

      {/* Table toolbar & content matching OrdersTable */}
      <div className="flex w-full flex-col gap-4">
        <div className="flex w-full items-center gap-2">
          <Skeleton className="h-8 flex-1 rounded-md" />
          <div className="flex shrink-0 items-center gap-2">
            <Skeleton className="size-8 rounded-md sm:hidden" />
            <Skeleton className="hidden h-8 w-80 rounded-full sm:block" />
            <Skeleton className="size-8 rounded-md" />
          </div>
        </div>

        <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="border-b border-border bg-muted/40 px-4 py-3">
            <div className="grid grid-cols-4 gap-4 md:grid-cols-8">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="hidden h-3.5 w-20 md:block" />
              <Skeleton className="hidden h-3.5 w-16 md:block" />
              <Skeleton className="hidden h-3.5 w-16 md:block" />
              <Skeleton className="h-3.5 w-16" />
              <Skeleton className="hidden h-3.5 w-20 md:block" />
              <Skeleton className="hidden h-3.5 w-20 md:block" />
              <Skeleton className="ms-auto h-3.5 w-8" />
            </div>
          </div>

          <div className="divide-y divide-border/50">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div
                key={idx}
                className="grid grid-cols-4 items-center gap-4 px-4 py-3 md:grid-cols-8"
              >
                <div className="flex items-center gap-2.5">
                  <Skeleton className="size-7 shrink-0 rounded-full" />
                  <div className="min-w-0 space-y-1">
                    <Skeleton className="h-3.5 w-28" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                </div>
                <div className="hidden space-y-1 md:block">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <Skeleton className="hidden h-3.5 w-16 md:block" />
                <Skeleton className="hidden h-5 w-16 rounded-full md:block" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="hidden h-3.5 w-20 md:block" />
                <Skeleton className="hidden h-3.5 w-24 md:block" />
                <Skeleton className="ms-auto size-7 rounded-md" />
              </div>
            ))}
          </div>
        </div>

        {/* Pagination bar */}
        <div className="flex w-full items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <Skeleton className="hidden h-4 w-24 sm:block" />
            <Skeleton className="h-8 w-18 rounded-md" />
            <Skeleton className="h-4 w-20" />
          </div>
          <div className="flex items-center gap-1.5">
            <Skeleton className="hidden size-8 rounded-md sm:block" />
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="hidden size-8 rounded-md sm:block" />
          </div>
        </div>
      </div>
    </div>
  )
}