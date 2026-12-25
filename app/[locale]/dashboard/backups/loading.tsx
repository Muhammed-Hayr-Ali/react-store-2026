/**
 * @file app/[locale]/dashboard/backups/loading.tsx
 * @role Loading skeleton for backups management page matching the dashboard layout.
 */

import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse space-y-6 px-2 py-4 md:px-4 md:py-6">
      {/* Header skeleton */}
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="h-7 w-44 rounded-md sm:h-8" />
          </div>
          <Skeleton className="mt-2 h-4 w-80 max-w-full rounded-md" />
        </div>
      </div>

      {/* Summary cards skeleton */}
      <div className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div
            key={i}
            className="flex flex-col justify-between rounded-xl border border-border bg-card px-4 py-3 shadow-xs"
          >
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-3 w-24 rounded-md" />
                <Skeleton className="h-6 w-12 rounded-md" />
              </div>
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <div className="mt-3 border-t border-border/50 pt-2">
              <Skeleton className="h-3 w-32 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      {/* Toolbar skeleton */}
      <div className="flex items-center gap-2">
        <Skeleton className="h-8 flex-1 rounded-md" />
        <Skeleton className="hidden h-8 w-64 rounded-full sm:block" />
        <Skeleton className="size-8 rounded-md" />
        <Skeleton className="h-8 w-24 rounded-md" />
        <Skeleton className="h-8 w-24 rounded-md" />
      </div>

      {/* Table skeleton */}
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="space-y-3 p-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-7 rounded-lg" />
                <div className="space-y-1">
                  <Skeleton className="h-3.5 w-36 rounded-md" />
                  <Skeleton className="h-2.5 w-10 rounded-md" />
                </div>
              </div>
              <Skeleton className="hidden h-4 w-20 rounded-md sm:block" />
              <Skeleton className="hidden h-4 w-12 rounded-md sm:block" />
              <Skeleton className="hidden h-5 w-20 rounded-full sm:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}