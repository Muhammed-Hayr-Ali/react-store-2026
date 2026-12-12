/**
 * @file components/auth/mfa-challenge-skeleton.tsx
 * @role Loading skeleton matching MfaChallengeCard layout and dimensions.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"

export function MfaChallengeSkeleton() {
  return (
    <div
      aria-busy="true"
      className="w-full max-w-md rounded-2xl border border-border/70 bg-card p-6 sm:p-8"
    >
      <div className="flex flex-col items-center">
        <Skeleton className="size-12 rounded-2xl" />
        <Skeleton className="mt-4 h-6 w-44" />
        <Skeleton className="mt-2 h-3.5 w-64" />
      </div>

      <div className="mt-6 flex justify-center gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="size-10 rounded-md sm:size-11" />
        ))}
      </div>

      <Skeleton className="mt-6 h-10 w-full rounded-md" />

      <div className="mt-6 flex justify-center border-t border-border/60 pt-4">
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>
    </div>
  )
}