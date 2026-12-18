/**
 * @file app/[locale]/dashboard/backups/loading.tsx
 * @role Loading skeleton for backups management page matching the dashboard layout.
 * @inputs None (no props).
 * @outputs Rendered JSX.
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

      {/* Export card skeleton */}
      <div className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-48 rounded-md" />
            <Skeleton className="h-4 w-72 max-w-full rounded-md" />
          </div>
          <Skeleton className="h-9 w-36 shrink-0 rounded-md" />
        </div>
      </div>

      {/* Restore & Preview card skeleton */}
      <div className="space-y-4 rounded-xl border border-border bg-card p-4 shadow-xs sm:p-6">
        <div className="space-y-2">
          <Skeleton className="h-5 w-52 rounded-md" />
          <Skeleton className="h-4 w-80 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-10 w-full rounded-md" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-10 w-full rounded-md" />
          <Skeleton className="h-10 w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-40 rounded-md" />
      </div>
    </div>
  )
}