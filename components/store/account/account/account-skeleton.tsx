/**
 * @file components/store/account/account/account-skeleton.tsx
 * @role Loading skeleton mirroring the exact layout and spacing of AccountSection.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { FieldSeparator } from "@/components/ui/field"
import { Skeleton } from "@/components/ui/skeleton"

export function AccountSkeleton() {
  return (
    <div
      aria-busy="true"
      className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8"
    >
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40 rounded-md" />
          <Skeleton className="h-4 w-64 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
      </div>

      <div className="flex w-full flex-col gap-8">
        {/* الصورة الشخصية */}
        <div className="flex flex-col gap-3.5">
          <Skeleton className="h-4 w-24 rounded-md" />
          <div className="flex flex-wrap items-center gap-5">
            <Skeleton className="size-20 shrink-0 rounded-full border border-border/70" />
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Skeleton className="h-9 w-32 rounded-md" />
                <Skeleton className="h-9 w-24 rounded-md" />
              </div>
              <Skeleton className="h-4 w-52 rounded-md" />
            </div>
          </div>
        </div>

        <FieldSeparator />

        {/* الحقول */}
        <div className="grid w-full grid-cols-1 gap-x-7 gap-y-7 sm:grid-cols-2">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="flex min-w-0 flex-col gap-2.5">
              <Skeleton className="h-4 w-24 rounded-md" />
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          ))}
        </div>

        {/* زر الحفظ */}
        <div>
          <Skeleton className="h-9 w-full rounded-md sm:w-36" />
        </div>
      </div>

      {/* قسم حذف الحساب */}
      <div className="flex flex-col gap-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1.5">
          <Skeleton className="h-4.5 w-28 rounded-md" />
          <Skeleton className="h-4 w-64 max-w-full rounded-md" />
        </div>
        <Skeleton className="h-9 w-32 shrink-0 rounded-md" />
      </div>
    </div>
  )
}