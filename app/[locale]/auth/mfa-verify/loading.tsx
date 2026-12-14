/**
 * @file app/[locale]/auth/mfa-verify/loading.tsx
 */

import { AuthBody } from "@/components/authentication/shared/auth-body"
import { Skeleton } from "@/components/ui/skeleton"

export default function MfaVerifyLoading() {
  return (
    <AuthBody aria-busy="true" className="flex flex-col gap-5">
      <div className="mb-2 flex flex-col items-center gap-1.5">
        <Skeleton className="mb-2 size-11 rounded-full" />
        <div className="flex h-7 items-center">
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="flex h-5 items-center">
          <Skeleton className="h-3 w-56" />
        </div>
      </div>
      <div dir="ltr" className="flex items-center justify-center gap-2 py-1">
        <Skeleton className="h-9.5 w-28.5 rounded-3xl sm:h-10 sm:w-30" />
        <Skeleton className="h-0.5 w-4" />
        <Skeleton className="h-9.5 w-28.5 rounded-3xl sm:h-10 sm:w-30" />
      </div>
      <div className="flex justify-center border-t border-border/60 pt-4">
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
    </AuthBody>
  )
}
