/**
 * @file components/store/account/protection-account/protection-account-skeleton.tsx
 * @role Loading skeleton mirroring the exact layout and spacing of ProtectionAccountSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

export function ProtectionAccountSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8"
    >
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-44 rounded-md" />
          <Skeleton className="h-4 w-64 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
      </div>

      {/* بطاقة المصادقة الثنائية */}
      <section className="overflow-hidden rounded-2xl border border-border/70 bg-card">
        <div className="flex items-start gap-3 p-5">
          <Skeleton className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-5 w-48 rounded-md" />
            <Skeleton className="h-4 w-full max-w-xl rounded-md" />
            <Skeleton className="h-4 w-3/4 max-w-md rounded-md" />
          </div>
        </div>

        {/* نموذج إعداد تطبيق المصادقة */}
        <div className="flex flex-col gap-3 border-t border-border/60 bg-muted/30 p-5 sm:flex-row sm:items-end">
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-28 rounded-md" />
            <Skeleton className="h-9 w-full rounded-md" />
          </div>
          <Skeleton className="h-9 w-full shrink-0 rounded-md sm:w-36" />
        </div>
      </section>
    </div>
  )
}