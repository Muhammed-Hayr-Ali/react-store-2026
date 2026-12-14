/**
 * @file components/store/account/addresses/addresses-skeleton.tsx
 * @role Loading skeleton mirroring the exact layout and spacing of AddressesSectionClient and AddressCard.
 * @inputs count?: number
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

interface AddressesSkeletonProps {
  count?: number
}

export function AddressesSkeleton({ count = 2 }: AddressesSkeletonProps) {
  return (
    <div
      aria-busy="true"
      className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8"
    >
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40 rounded-md" />
          <Skeleton className="h-4 w-56 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
      </div>

      {/* البطاقات */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card"
          >
            <div className="flex flex-1 flex-col gap-4 p-5">
              <div className="flex items-start gap-3">
                <Skeleton className="size-10 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1 space-y-1">
                  <Skeleton className="h-5 w-24 rounded-md" />
                  <Skeleton className="h-4 w-36 rounded-md" />
                </div>
                {index === 0 && <Skeleton className="h-5 w-16 rounded-full" />}
              </div>

              <div className="space-y-1">
                <Skeleton className="h-5 w-3/4 rounded-md" />
                <Skeleton className="h-4 w-1/2 rounded-md" />
              </div>

              <div className="mt-auto flex flex-wrap items-center gap-x-5 gap-y-2">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-4 w-28 rounded-md" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3 py-2.5">
              <div className="flex items-center gap-1">
                <Skeleton className="h-8 w-20 rounded-md" />
                <Skeleton className="h-8 w-20 rounded-md" />
              </div>
              {index > 0 && <Skeleton className="ms-auto h-8 w-28 rounded-md" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}