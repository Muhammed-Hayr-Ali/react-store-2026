import { Skeleton } from "@/components/ui/skeleton"

export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse space-y-8 px-2 py-4 md:px-4 md:py-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between border-b border-border/40 pb-3">
          <div>
            <Skeleton className="h-7 w-48 rounded-md" />
            <Skeleton className="mt-1.5 h-4 w-72 max-w-full rounded-md" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex h-32 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-28 rounded-md" />
                <Skeleton className="size-8 rounded-lg" />
              </div>
              <div className="space-y-1.5">
                <Skeleton className="h-7 w-24 rounded-md" />
                <Skeleton className="h-3 w-36 rounded-md" />
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-64 rounded-xl border border-border bg-card p-4 shadow-xs lg:col-span-2" />
          <div className="h-64 rounded-xl border border-border bg-card p-4 shadow-xs" />
        </div>
      </div>
    </div>
  )
}