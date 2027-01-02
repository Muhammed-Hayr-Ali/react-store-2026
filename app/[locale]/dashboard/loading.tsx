/**
 * @file app/[locale]/dashboard/loading.tsx
 * @description Loading skeleton mirroring the categories soft sheet, header, filter toolbar, hierarchical table, and pagination.
 */

import { Skeleton } from "@/components/ui/skeleton"

export default function CategoriesLoading() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading categories"
      className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4"
    >
      {/* Header */}
      <div className="flex flex-col gap-3 px-1 pb-1 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-9 rounded-full bg-background" />
            <Skeleton className="h-7 w-40 rounded-full bg-background" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/80" />
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/80" />
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/80" />
          </div>
        </div>
      </div>

      {/* Toolbar + Table inside one rounded-3xl sheet */}
      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex w-full items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <Skeleton className="h-9 flex-1 rounded-full bg-muted/60" />
          <div className="flex shrink-0 items-center gap-1.5">
            <Skeleton className="size-9 rounded-full bg-muted/60 sm:hidden" />
            <Skeleton className="hidden h-9 w-64 rounded-full bg-muted/60 sm:block" />
            <Skeleton className="size-9 rounded-full bg-muted/60" />
            <Skeleton className="size-9 rounded-full bg-muted/60 sm:w-32" />
          </div>
        </div>

        {/* Column headers */}
        <div className="border-b border-border/50 bg-muted/35 px-4 py-3">
          <div className="grid grid-cols-3 gap-4 md:grid-cols-4">
            <Skeleton className="h-3.5 w-28 rounded-full bg-background/80" />
            <Skeleton className="hidden h-3.5 w-16 rounded-full bg-background/80 md:block" />
            <Skeleton className="h-3.5 w-20 rounded-full bg-background/80" />
            <Skeleton className="ms-auto h-3.5 w-8 rounded-full bg-background/80" />
          </div>
        </div>

        {/* Hierarchical rows */}
        <div className="divide-y divide-border/40">
          {Array.from({ length: 8 }).map((_, idx) => {
            const isChild = idx % 3 === 1
            const isGrandChild = idx % 3 === 2

            return (
              <div
                key={idx}
                className="grid grid-cols-3 items-center gap-4 px-4 py-3 md:grid-cols-4"
              >
                <div
                  className="flex min-w-0 items-center gap-2.5"
                  style={{
                    paddingInlineStart: isGrandChild
                      ? "28px"
                      : isChild
                        ? "14px"
                        : "0px",
                  }}
                >
                  {(isChild || isGrandChild) && (
                    <Skeleton className="size-3.5 shrink-0 rounded-sm bg-muted/50" />
                  )}
                  <Skeleton className="size-9 shrink-0 rounded-full bg-muted/60" />
                  <div className="min-w-0 space-y-1.5">
                    <Skeleton className="h-3.5 w-32 rounded-full bg-muted/60" />
                    <Skeleton className="h-3 w-24 rounded-full bg-muted/50" />
                  </div>
                </div>

                <div className="hidden md:block">
                  <Skeleton className="h-6 w-8 rounded-full bg-muted/60" />
                </div>

                <div>
                  <Skeleton className="h-6 w-20 rounded-full bg-muted/60" />
                </div>

                <div className="flex justify-end">
                  <Skeleton className="size-8 rounded-full bg-muted/60" />
                </div>
              </div>
            )
          })}
        </div>
      </div>

      {/* Pagination bar */}
      <div className="flex w-full items-center justify-between gap-2 rounded-3xl bg-background px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Skeleton className="hidden h-4 w-24 rounded-full bg-muted/60 sm:block" />
          <Skeleton className="h-8 w-18 rounded-full bg-muted/60" />
          <Skeleton className="h-4 w-20 rounded-full bg-muted/60" />
        </div>
        <div className="flex items-center gap-1.5">
          <Skeleton className="hidden size-8 rounded-full bg-muted/60 sm:block" />
          <Skeleton className="size-8 rounded-full bg-muted/60" />
          <Skeleton className="size-8 rounded-full bg-muted/60" />
          <Skeleton className="hidden size-8 rounded-full bg-muted/60 sm:block" />
        </div>
      </div>
    </div>
  )
}