/**
 * @file components/store/account/orders/orders-skeleton.tsx
 * @role Loading skeleton mirroring the exact layout and spacing of OrdersSectionClient and OrderCard.
 * @inputs count?: number
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

interface OrdersSkeletonProps {
  count?: number
}

export function OrdersSkeleton({ count = 3 }: OrdersSkeletonProps) {
  return (
    <div
      aria-busy="true"
      className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8"
    >
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-36 rounded-md" />
          <Skeleton className="h-4 w-60 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-32 shrink-0 rounded-md" />
      </div>

      {/* أزرار التصفية */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center gap-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <Skeleton key={index} className="h-8 w-24 rounded-full" />
          ))}
        </div>

        {/* بطاقات الطلبات */}
        <div className="grid grid-cols-1 gap-4">
          {Array.from({ length: count }).map((_, index) => (
            <div
              key={index}
              className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card"
            >
              <div className="flex flex-col gap-4 p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Skeleton className="size-10 shrink-0 rounded-xl" />
                    <div className="space-y-1.5">
                      <Skeleton className="h-5 w-32 rounded-md" />
                      <Skeleton className="h-4 w-48 rounded-md" />
                    </div>
                  </div>
                  <Skeleton className="h-7 w-24 shrink-0 rounded-full" />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/50 pt-3.5">
                  <div className="flex items-center gap-2.5">
                    <div className="flex items-center -space-x-2 rtl:space-x-reverse">
                      <Skeleton className="size-11 rounded-xl border-2 border-card" />
                      <Skeleton className="size-11 rounded-xl border-2 border-card" />
                    </div>
                    <div className="space-y-1.5">
                      <Skeleton className="h-4 w-40 rounded-md" />
                      <Skeleton className="h-3.5 w-28 rounded-md" />
                    </div>
                  </div>

                  <div className="ms-auto space-y-1">
                    <Skeleton className="ms-auto h-3 w-12 rounded-md" />
                    <Skeleton className="h-5 w-24 rounded-md" />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3 py-2.5">
                <Skeleton className="h-8 w-28 rounded-md" />
                <Skeleton className="ms-auto h-8 w-28 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}