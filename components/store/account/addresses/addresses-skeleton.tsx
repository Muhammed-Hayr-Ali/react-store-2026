/**
 * @file components/store/account/addresses/addresses-skeleton.tsx
 * @role Loading skeleton matching the layout and dimensions of AddressesSection and AddressCard.
 * @inputs count?: number
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

interface AddressesSkeletonProps {
  count?: number
}

export function AddressesSkeleton({ count = 2 }: AddressesSkeletonProps) {
  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-7 w-28" />
        </div>

        <Skeleton className="h-9 w-36 rounded-md" />
      </div>

      {/* Cards Grid Skeleton */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-5"
          >
            <div className="space-y-3">
              {/* Label + Default Badge */}
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-24" />
                {index === 0 && <Skeleton className="h-5 w-14 rounded-full" />}
              </div>

              {/* Recipient, Phone, Location, Building Details */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-3.5 shrink-0 rounded-full" />
                  <Skeleton className="h-3.5 w-32" />
                </div>

                <div className="flex items-center gap-2">
                  <Skeleton className="size-3.5 shrink-0 rounded-full" />
                  <Skeleton className="h-3.5 w-28" />
                </div>

                <div className="flex items-center gap-2">
                  <Skeleton className="size-3.5 shrink-0 rounded-full" />
                  <Skeleton className="h-3.5 w-3/4" />
                </div>

                <Skeleton className="ms-5.5 h-3 w-1/2" />
              </div>
            </div>

            {/* Action Buttons Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-3.5">
              <div className="flex items-center gap-2">
                <Skeleton className="h-8 w-16 rounded-md" />
                <Skeleton className="h-8 w-16 rounded-md" />
              </div>

              {index > 0 && <Skeleton className="h-8 w-24 rounded-md" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}