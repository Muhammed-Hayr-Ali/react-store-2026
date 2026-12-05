/**
 * @file components/account/addresses/addresses-skeleton.tsx
 * @role Loading skeleton for the saved delivery addresses section.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */
import { Skeleton } from "@/components/ui/skeleton"

export function AddressesSkeleton() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="h-7 w-44 rounded-lg" />
        </div>
        <Skeleton className="h-10 w-36 rounded-xl" />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {Array.from({ length: 2 }).map((_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between space-y-4 rounded-2xl border bg-card p-5"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-5 w-28 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-4 w-36 rounded-md" />
              <Skeleton className="h-4 w-32 rounded-md" />
              <Skeleton className="h-4 w-48 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}