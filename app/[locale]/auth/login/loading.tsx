/**
 * @file app/[locale]/auth/login/loading.tsx
 */

import { AuthBody } from "@/components/authentication/shared/auth-body"
import { Skeleton } from "@/components/ui/skeleton"

export default function LoginLoading() {
  return (
    <AuthBody aria-busy="true" className="flex flex-col gap-4.5">
      <div className="mb-2.5 flex flex-col items-center gap-1.5">
        <div className="flex h-7 items-center">
          <Skeleton className="h-5 w-44" />
        </div>
        <div className="flex h-5 items-center">
          <Skeleton className="h-3 w-56" />
        </div>
      </div>
      <Skeleton className="h-10 w-full rounded-full" />
      <div className="flex flex-col gap-1.5">
        <Skeleton className="h-10 w-full rounded-full" />
        <div className="flex h-4.5 items-center justify-end pt-0.5">
          <Skeleton className="h-2.5 w-24" />
        </div>
      </div>
      <div className="pt-1">
        <Skeleton className="h-10 w-full rounded-full" />
      </div>
      <div className="flex h-5 items-center gap-2">
        <Skeleton className="h-px flex-1" />
        <Skeleton className="h-2.5 w-20" />
        <Skeleton className="h-px flex-1" />
      </div>
      <Skeleton className="h-10 w-full rounded-full" />
      <div className="flex h-4.5 items-center justify-center">
        <Skeleton className="h-2.5 w-64 max-w-full" />
      </div>
      <div className="flex h-4.5 items-center justify-center mt-1">
        <Skeleton className="h-2.5 w-44" />
      </div>
    </AuthBody>
  )
}
