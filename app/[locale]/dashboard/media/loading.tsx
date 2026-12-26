/**
 * @file app/[locale]/dashboard/media/loading.tsx
 * @role Loading skeleton mirroring the media page header and MediaManager layout.
 */

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const FILE_TILES = 11

/**
 * Text placeholder. It is an inline span, so the surrounding element keeps the
 * same line height as the real text.
 */
function Text({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-block h-[0.75em] max-w-full animate-pulse rounded-sm bg-muted align-middle",
        className
      )}
    />
  )
}

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      {/* Page header */}
      <header className="flex items-center gap-2 border-b border-border/40 pb-4">
        <Skeleton className="size-7 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl">
            <Text className="w-40" />
          </h1>
          <p className="mt-1 text-xs sm:text-sm">
            <Text className="w-80" />
          </p>
        </div>
      </header>

      {/* MediaManager */}
      <div className="w-full min-w-0 space-y-4">
        {/* MediaSummary: files, folders, size */}
        <div className="hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-3">
          {Array.from({ length: 3 }, (_, index) => (
            <div
              key={index}
              className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3"
            >
              <div className="flex items-center justify-between">
                <div className="min-w-0 space-y-0.5 sm:space-y-1">
                  <p className="text-[10px] sm:text-xs">
                    <Text className="w-20" />
                  </p>
                  <p className="text-base sm:text-xl">
                    <Text className="w-10" />
                  </p>
                </div>
                <Skeleton className="size-7 shrink-0 rounded-lg sm:size-8" />
              </div>
              <div className="mt-3 flex items-center gap-1 border-t border-border/50 pt-2 text-[10px]">
                <Skeleton className="size-2 rounded-full" />
                <span>
                  <Text className="w-24" />
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Browser */}
        <section className="space-y-2.5">
          {/* Toolbar: bucket select + create folder, select all, refresh */}
          <div className="flex min-h-8 flex-wrap items-center justify-between gap-2">
            <Skeleton className="h-8 w-36 rounded-md" />
            <div className="flex items-center gap-1">
              {Array.from({ length: 3 }, (_, index) => (
                <Skeleton key={index} className="size-8 rounded-md" />
              ))}
            </div>
          </div>

          {/* Breadcrumb bar */}
          <div className="flex min-h-9 items-center rounded-lg border border-border/60 bg-muted/30 px-2.5 py-1.5 text-xs">
            <div className="flex items-center gap-1 px-2">
              <Skeleton className="size-3.5 rounded-sm" />
              <span>
                <Text className="w-12" />
              </span>
            </div>
          </div>

          {/* Grid: upload tile + files */}
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            <div className="flex aspect-square flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-2 text-xs">
              <Skeleton className="size-5 rounded-md" />
              <span>
                <Text className="w-16" />
              </span>
            </div>

            {Array.from({ length: FILE_TILES }, (_, index) => (
              <div key={index} className="space-y-1">
                <Skeleton className="aspect-square w-full rounded-lg" />
                <div className="px-0.5 text-[11px]">
                  <Text className="w-3/4" />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
