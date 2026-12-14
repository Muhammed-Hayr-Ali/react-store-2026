/**
 * @file components/store/account/wishlists/wishlists-skeleton.tsx
 * @role Loading skeleton mirroring the exact layout and spacing of WishlistsSectionClient and WishlistProductCard.
 * @inputs count?: number
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

interface WishlistsSkeletonProps {
  count?: number
}

export function WishlistsSkeleton({ count = 4 }: WishlistsSkeletonProps) {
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
        <Skeleton className="h-9 w-32 shrink-0 rounded-full" />
      </div>

      {/* البطاقات */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card"
          >
            <Skeleton className="aspect-square w-full rounded-none" />
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div className="min-h-10 space-y-1">
                <Skeleton className="h-4 w-full rounded-md" />
                <Skeleton className="h-4 w-2/3 rounded-md" />
              </div>
              <Skeleton className="mt-auto h-5 w-1/3 rounded-md" />
              <Skeleton className="mt-1 h-9 w-full rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}