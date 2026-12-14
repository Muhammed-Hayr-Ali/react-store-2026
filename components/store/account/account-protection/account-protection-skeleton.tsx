/**
 * @file components/store/account/account-protection/account-protection-skeleton.tsx
 * @role Loading skeleton matching AccountProtectionSectionClient layout.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

export function AccountProtectionSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex w-full flex-col gap-8 px-4 md:px-6 lg:px-8"
    >
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-8 w-44 rounded-lg" />
          <Skeleton className="h-4 w-56 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>

      {/* Main Card Skeleton */}
      <div className="overflow-hidden rounded-2xl border border-border/70 bg-card">
        <div className="flex items-start gap-3 p-5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1">
            <Skeleton className="h-5 w-40 rounded-md" />
            <Skeleton className="h-4 w-full max-w-lg rounded-md" />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border/60 bg-muted/30 p-5 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-9 w-full rounded-3xl" />
          </div>
          <Skeleton className="h-9 w-full rounded-md sm:w-36" />
        </div>
      </div>
    </div>
  )
}
