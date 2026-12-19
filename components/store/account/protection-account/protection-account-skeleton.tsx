/**
 * @file components/store/account/account-protection/protection-account-skeleton.tsx
 * @role Loading skeleton mirroring the flat layout and spacing of ProtectionAccountSectionClient.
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
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Skeleton className="h-7 w-40 rounded-md" />
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
          <Skeleton className="h-4 w-64 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-36 shrink-0 rounded-md" />
      </div>

      <section className="flex flex-col gap-2">
        <Skeleton className="h-4 w-44 rounded-md" />
        <Skeleton className="h-3.5 w-full max-w-xl rounded-md" />
      </section>
    </div>
  )
}