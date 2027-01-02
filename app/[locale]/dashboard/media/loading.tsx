/**
 * @file app/[locale]/dashboard/media/loading.tsx
 * @role Loading skeleton mirroring the media page header and MediaManager layout.
 */

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const FILE_TILES = 11

function Text({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-[0.75em] max-w-full animate-pulse rounded-full bg-muted align-middle",
        className
      )}
    />
  )
}

export default function Loading() {
  return (
    <div className="w-full min-w-0 space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      <div className="flex flex-col gap-2 px-1 pb-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-9 shrink-0 rounded-full bg-background" />
            <h1 className="text-2xl md:text-3xl">
              <Text className="w-40" />
            </h1>
          </div>
          <p className="mt-1 text-xs">
            <Text className="w-80" />
          </p>
        </div>
      </div>

      <section className="overflow-hidden rounded-3xl bg-background">
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border/50 px-3 py-2.5 sm:px-4">
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-9 w-36 rounded-full" />
            <Skeleton className="hidden h-6 w-16 rounded-full sm:inline-block" />
          </div>

          <div className="flex items-center gap-1.5">
            {Array.from({ length: 3 }, (_, index) => (
              <Skeleton key={index} className="size-8 rounded-full" />
            ))}
          </div>
        </div>

        <div className="space-y-3 p-3 sm:p-4">
          <div className="flex min-h-10 items-center rounded-2xl bg-muted/40 px-3 py-1.5">
            <div className="flex items-center gap-1.5 px-1">
              <Skeleton className="size-3.5 rounded-full" />
              <span className="text-xs">
                <Text className="w-16" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 lg:grid-cols-6">
            <div className="flex aspect-square flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-border/80 bg-muted/25 p-3 text-xs">
              <Skeleton className="size-5 rounded-full" />
              <span>
                <Text className="w-16" />
              </span>
            </div>

            {Array.from({ length: FILE_TILES }, (_, index) => (
              <div key={index} className="space-y-1">
                <Skeleton className="aspect-square w-full rounded-2xl" />
                <div className="px-1 text-[11px]">
                  <Text className="w-3/4" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}