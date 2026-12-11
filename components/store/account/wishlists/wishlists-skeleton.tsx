/**
 * @file components/store/account/wishlists/wishlists-skeleton.tsx
 * @role Loading skeleton matching the layout and dimensions of WishlistsSectionClient and WishlistProductCard.
 * @inputs count?: number
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

interface WishlistsSkeletonProps {
  count?: number
}

export function WishlistsSkeleton({ count = 3 }: WishlistsSkeletonProps) {
  return (
    <div aria-busy="true" className="flex w-full flex-col gap-8">
      {/* Header Skeleton */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="mt-1 h-8 w-40" />
          <Skeleton className="h-4 w-60" />
        </div>

        <Skeleton className="h-8 w-32 rounded-md" />
      </div>

      {/* Wishlist Cards Grid Skeleton */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: count }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between gap-4 rounded-2xl border border-border/70 bg-card p-4"
          >
            <div className="space-y-3">
              <Skeleton className="aspect-square w-full rounded-xl" />

              <div className="space-y-1.5">
                <Skeleton className="h-4 w-4/5" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-3">
              <Skeleton className="h-8 flex-1 rounded-md" />
              <Skeleton className="size-8 shrink-0 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}