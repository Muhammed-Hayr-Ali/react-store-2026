/**
 * @file components/authentication/mfa-challenge-skeleton.tsx
 * @role Loading skeleton matching MfaChallengeCard inside the auth card.
 */

import { Skeleton } from "@/components/ui/skeleton"
import { AuthBody } from "./auth-body"

export function MfaChallengeSkeleton() {
  return (
    <AuthBody aria-busy="true" className="space-y-6">
      <div className="flex flex-col items-center gap-2">
        <Skeleton className="mb-2 size-12 rounded-full" />
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-64" />
      </div>
      <div className="flex justify-center gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="size-10 rounded-md sm:size-11" />
        ))}
      </div>
      <Skeleton className="h-10 w-full rounded-md" />
      <div className="flex justify-center border-t border-border/60 pt-4">
        <Skeleton className="h-8 w-28 rounded-md" />
      </div>
    </AuthBody>
  )
}
