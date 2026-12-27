/**
 * @file app/[locale]/pos/loading.tsx
 * @outputs Rendered JSX.
 *
 * Loading skeleton mirroring the desktop split layout and mobile bottom bar
 * of POSScreen.
 */

import { Skeleton } from "@/components/ui/skeleton"

export default function PosLoading() {
  return (
    <div
      aria-busy="true"
      className="grid h-[100dvh] w-full grid-cols-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-background lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_26rem]"
    >
      {/* Mobile: search, then the order */}
      <div className="min-h-0 space-y-4 overflow-hidden p-3 lg:hidden">
        <Skeleton className="h-14 w-full rounded-full" />
        <Skeleton className="h-28 w-full rounded-2xl" />
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>

      {/* Catalog pane */}
      <main className="hidden min-h-0 min-w-0 flex-col lg:flex">
        <div className="shrink-0 space-y-3 border-b border-border/70 p-3 lg:p-4">
          <div className="flex items-center gap-2">
            <Skeleton className="h-11 flex-1 rounded-full" />
            <Skeleton className="h-11 w-11 shrink-0 rounded-full sm:w-28" />
          </div>

          {/* Mobile picker */}
          <Skeleton className="h-11 w-full rounded-xl lg:hidden" />

          {/* Desktop category pills */}
          <div className="hidden gap-2 overflow-hidden pb-1 lg:flex">
            <Skeleton className="h-9 w-24 shrink-0 rounded-full" />
            <Skeleton className="h-9 w-28 shrink-0 rounded-full" />
            <Skeleton className="h-9 w-20 shrink-0 rounded-full" />
            <Skeleton className="h-9 w-32 shrink-0 rounded-full" />
            <Skeleton className="h-9 w-24 shrink-0 rounded-full" />
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden p-3 lg:p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
            {Array.from({ length: 12 }).map((_, index) => (
              <div
                key={index}
                className="flex flex-col rounded-2xl border border-border/70 bg-card p-2"
              >
                <Skeleton className="aspect-square w-full rounded-xl" />
                <Skeleton className="mt-2.5 h-4 w-4/5 rounded-md" />
                <Skeleton className="mt-1.5 h-4 w-1/2 rounded-md" />
                <div className="mt-2 flex items-center justify-between gap-2 pb-1">
                  <Skeleton className="h-3.5 w-16 rounded-md" />
                  <Skeleton className="h-4 w-12 rounded-full" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      {/* Desktop order panel */}
      <aside className="hidden min-h-0 flex-col border-s border-border/70 lg:flex">
        <div className="border-b border-border/70 px-4 py-4">
          <Skeleton className="h-5 w-28 rounded-md" />
        </div>

        <div className="flex-1 space-y-4 overflow-hidden p-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="space-y-2 border-b border-border/60 pb-3.5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-4 w-3/4 rounded-md" />
                  <Skeleton className="h-3.5 w-1/3 rounded-md" />
                </div>
                <Skeleton className="h-4 w-16 rounded-md" />
              </div>
              <div className="flex items-center justify-between">
                <Skeleton className="h-8 w-24 rounded-full" />
                <Skeleton className="h-8 w-8 rounded-full" />
              </div>
            </div>
          ))}
        </div>

        <div className="shrink-0 space-y-3 border-t border-border/70 bg-muted/20 p-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-5 w-20 rounded-md" />
            <Skeleton className="h-5 w-24 rounded-md" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Skeleton className="h-9 rounded-full" />
            <Skeleton className="h-9 rounded-full" />
          </div>
          <Skeleton className="h-12 w-full rounded-full" />
        </div>
      </aside>

      {/* Mobile bottom cart bar */}
      <div className="border-t border-border/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <Skeleton className="h-28 w-full rounded-2xl" />
      </div>
    </div>
  )
}