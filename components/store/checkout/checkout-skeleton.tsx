/**
 * @file components/store/checkout/checkout-skeleton.tsx
 * @role Loading skeleton mirroring the CheckoutSection layout.
 */

import { Skeleton } from "@/components/ui/skeleton"

export function CheckoutSkeleton() {
  return (
    <div aria-busy="true" className="space-y-6">
      <div className="flex items-center justify-center gap-4 border-b border-border/60 pb-5">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-px w-8" />
        <Skeleton className="h-6 w-28 rounded-full" />
        <Skeleton className="h-px w-8" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8">
        <div className="space-y-6 lg:col-span-8">
          <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-5">
            <Skeleton className="h-8 w-48 rounded-md" />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-5">
            <Skeleton className="h-6 w-40 rounded-md" />
            <Skeleton className="h-12 w-full rounded-xl" />
            <Skeleton className="h-64 w-full rounded-xl" />
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 lg:col-span-4">
          <Skeleton className="h-5 w-32 rounded-md" />
          <Skeleton className="h-12 w-full rounded-xl" />
          <Skeleton className="h-32 w-full rounded-xl" />
          <Skeleton className="h-20 w-full rounded-xl" />
        </div>
      </div>
    </div>
  )
}