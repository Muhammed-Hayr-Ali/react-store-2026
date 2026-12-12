/**
 * @file components/store/account/account-protection/account-protection-skeleton.tsx
 * @role Loading skeleton matching AccountProtectionSectionClient layout.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

export function AccountProtectionSkeleton() {
  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="mt-1 h-8 w-44" />
          <Skeleton className="h-4 w-64" />
        </div>

        <Skeleton className="h-6 w-24 rounded-full" />
      </div>

      {/* Main Card Skeleton */}
      <div className="rounded-2xl border border-border/70 bg-card p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="h-3.5 w-full max-w-lg" />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 border-t border-border/60 pt-5 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <Skeleton className="h-9 w-36 rounded-md" />
        </div>
      </div>
    </div>
  )
}