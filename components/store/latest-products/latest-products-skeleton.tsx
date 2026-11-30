/**
 * @file components/store/latest-products/latest-products-skeleton.tsx
 * @role Loading placeholder matching the latest products grid layout.
 * @inputs showViewAll
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"
import {
  LATEST_PRODUCTS_GRID_CLASS,
  LATEST_PRODUCTS_LIMIT,
} from "./latest-products-grid"

interface LatestProductsSkeletonProps {
  /** فعّله إذا كنت تمرر viewAllHref للقسم */
  showViewAll?: boolean
}

export function LatestProductsSkeleton({
  showViewAll = false,
}: LatestProductsSkeletonProps) {
  return (
    <div aria-hidden="true" className="space-y-6 sm:space-y-10">
      {/* الترويسة */}
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 space-y-1.5 sm:space-y-2">
          {/* العنوان */}
          <div className="flex h-8 items-center sm:h-10">
            <Skeleton className="h-6 w-44 sm:h-8 sm:w-64" />
          </div>
          {/* الوصف */}
          <div className="flex h-5 items-center sm:h-6">
            <Skeleton className="h-3.5 w-64 max-w-full sm:h-4 sm:w-80" />
          </div>
        </div>

        {showViewAll && <Skeleton className="h-5 w-20 shrink-0 sm:h-6" />}
      </div>

      {/* شبكة المنتجات */}
      <ul className={LATEST_PRODUCTS_GRID_CLASS}>
        {Array.from({ length: LATEST_PRODUCTS_LIMIT }, (_, index) => (
          <li key={index} className="min-w-0">
            <div className="flex h-full flex-col">
              {/* الصورة */}
              <Skeleton className="aspect-square w-full rounded-3xl" />

              <div className="flex flex-1 flex-col px-1 pt-3 sm:pt-4">
                {/* حالة المنتج: الخصم أو النفاد */}
                <div className="h-4" />

                {/* اسم المنتج */}
                <div className="mt-1 flex h-5 items-center sm:h-6">
                  <Skeleton className="h-3.5 w-3/4" />
                </div>

                {/* الوصف: سطران */}
                <div className="mt-1">
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3 w-full" />
                  </div>
                  <div className="flex h-5 items-center">
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>

                {/* السعر وزر السلة */}
                <div className="mt-auto flex items-center justify-between gap-2 pt-3">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="size-9 shrink-0 rounded-full" />
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
