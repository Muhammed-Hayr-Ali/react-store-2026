/**
 * @file app/[locale]/dashboard/loading.tsx
 * @role Loading skeleton mirroring the layout of the Admin Overview.
 */

import { Skeleton } from "@/components/ui/skeleton"

function Block({ rows }: { rows: number }) {
  return (
    <div className="space-y-4 bg-background p-4">
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-4 w-full" />
      ))}
    </div>
  )
}

export default function DashboardLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading dashboard"
      className="mx-auto w-full max-w-7xl space-y-4 px-2 py-4 md:px-4 md:py-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-2">
          <Skeleton className="h-5 w-44" />
          <Skeleton className="h-3 w-64" />
        </div>
        <Skeleton className="h-8 w-32 rounded-md" />
      </div>

      <div className="flex flex-col gap-px overflow-hidden rounded-2xl border border-border bg-border">
        <div className="grid grid-cols-1 gap-px lg:grid-cols-3">
          <div className="space-y-4 bg-background p-4 lg:col-span-2">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <Block rows={5} />
        </div>

        {Array.from({ length: 2 }, (_, strip) => (
          <div key={strip} className="flex flex-col gap-px">
            <div className="bg-background p-3">
              <Skeleton className="h-5 w-24" />
            </div>
            <div className="grid grid-cols-2 gap-px lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, index) => (
                <Block key={index} rows={3} />
              ))}
            </div>
          </div>
        ))}

        <div className="grid grid-cols-1 gap-px lg:grid-cols-3">
          <div className="bg-background lg:col-span-2">
            <Block rows={9} />
          </div>
          <Block rows={9} />
        </div>
      </div>
    </div>
  )
}
