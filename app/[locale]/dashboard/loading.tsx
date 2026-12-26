/**
 * @file /loading.tsx
 * @role Loading skeleton for the products management page, mirroring page.tsx, ProductsSummary and ProductsTable.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { Skeleton } from "@/components/ui/skeleton"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { cn } from "@/lib/utils"

/** Same order as ProductsSummary: active, expiring soon, low stock. */
const SUMMARY_CARDS = [
  { id: "active", legendClassName: "gap-3", legend: ["w-8", "w-12"] },
  {
    id: "expiring",
    legendClassName: "flex-wrap gap-2",
    legend: ["w-10", "w-10", "w-11", "w-11", "w-8"],
  },
  { id: "low-stock", legendClassName: "gap-3", legend: ["w-16", "w-14"] },
]

/** Default page size in ProductsTable: 10 on desktop, 20 on mobile. */
const DESKTOP_ROWS = 10
const MOBILE_ROWS = 20

/** Columns that ProductsTable hides on mobile. */
const DESKTOP_ONLY = "hidden md:table-cell"

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      {/* Page header */}
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <Skeleton className="size-7 rounded-lg" />
            <Skeleton className="h-7 w-40 rounded-md sm:h-8" />
          </div>
          <Skeleton className="mt-1 h-4 w-80 max-w-full rounded-md sm:h-5" />
        </div>
      </div>

      {/* Summary cards (ProductsSummary) */}
      <div className="hidden grid-cols-1 gap-3 sm:grid sm:grid-cols-3">
        {SUMMARY_CARDS.map((card) => (
          <div
            key={card.id}
            className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 space-y-0.5 sm:space-y-1">
                <div className="flex h-4 items-center">
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
                <div className="flex h-7 items-center">
                  <Skeleton className="h-5 w-10 rounded-md" />
                </div>
              </div>
              <Skeleton className="size-7 shrink-0 rounded-lg sm:size-8" />
            </div>
            <div
              className={cn(
                "mt-3 flex items-center border-t border-border/50 pt-2",
                card.legendClassName
              )}
            >
              {card.legend.map((width, index) => (
                <div key={index} className="flex h-3.75 items-center gap-1">
                  <Skeleton className="size-2 rounded-full" />
                  <Skeleton className={cn("h-2.5 rounded-md", width)} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* DataTable wrapper: toolbar, table and pagination are spaced by gap-4 */}
      <div className="flex w-full flex-col justify-start gap-4">
        {/* Toolbar */}
        <div className="flex w-full items-center gap-2">
          <Skeleton className="h-8 min-w-0 flex-1 rounded-md" />
          <div className="flex shrink-0 items-center gap-2">
            {/* Mobile filter button */}
            <Skeleton className="size-8 rounded-md sm:hidden" />
            {/* Desktop filter tabs */}
            <div className="hidden h-8 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
              <Skeleton className="h-full w-16 rounded-full" />
              <div className="flex h-full items-center px-2.5">
                <Skeleton className="h-3 w-16 rounded-md" />
              </div>
              <div className="flex h-full items-center px-2.5">
                <Skeleton className="h-3 w-20 rounded-md" />
              </div>
            </div>
            {/* Column toggle */}
            <Skeleton className="size-8 shrink-0 rounded-md" />
            {/* Add product */}
            <Skeleton className="size-8 shrink-0 rounded-md sm:w-28" />
          </div>
        </div>

        {/* Table */}
        <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="overflow-x-auto [overflow-anchor:none]">
            <Table className="w-full">
              <TableHeader className="bg-muted/40">
                <TableRow>
                  {/* Product */}
                  <TableHead>
                    <Skeleton className="h-4 w-20 rounded-md" />
                  </TableHead>
                  {/* Category */}
                  <TableHead className={DESKTOP_ONLY}>
                    <Skeleton className="h-4 w-16 rounded-md" />
                  </TableHead>
                  {/* Brand */}
                  <TableHead className={DESKTOP_ONLY}>
                    <Skeleton className="h-4 w-20 rounded-md" />
                  </TableHead>
                  {/* Pack cost */}
                  <TableHead className={DESKTOP_ONLY}>
                    <Skeleton className="h-4 w-20 rounded-md" />
                  </TableHead>
                  {/* Pricing currency */}
                  <TableHead className={DESKTOP_ONLY}>
                    <Skeleton className="h-4 w-20 rounded-md" />
                  </TableHead>
                  {/* Status */}
                  <TableHead>
                    <Skeleton className="h-4 w-14 rounded-md" />
                  </TableHead>
                  {/* Actions (no header label) */}
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {Array.from({ length: MOBILE_ROWS }, (_, index) => (
                  <TableRow
                    key={index}
                    className={cn(index >= DESKTOP_ROWS && "md:hidden")}
                  >
                    <TableCell className="py-2.5">
                      <div className="flex items-center gap-2.5">
                        <Skeleton className="size-7 shrink-0 rounded-[50%] corner-squircle" />
                        <div className="flex min-w-0 flex-col">
                          <div className="flex h-5 items-center">
                            <Skeleton className="h-3.5 w-32 rounded-md sm:w-40" />
                          </div>
                          <div className="hidden h-4 items-center sm:flex">
                            <Skeleton className="h-2.5 w-28 rounded-md" />
                          </div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell className={cn("py-2.5", DESKTOP_ONLY)}>
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </TableCell>
                    <TableCell className={cn("py-2.5", DESKTOP_ONLY)}>
                      <Skeleton className="h-4 w-20 rounded-md" />
                    </TableCell>
                    <TableCell className={cn("py-2.5", DESKTOP_ONLY)}>
                      <Skeleton className="h-4 w-24 rounded-md" />
                    </TableCell>
                    <TableCell className={cn("py-2.5", DESKTOP_ONLY)}>
                      <Skeleton className="h-5 w-20 rounded-full" />
                    </TableCell>
                    <TableCell className="py-2.5">
                      <Skeleton className="h-5 w-16 rounded-full" />
                    </TableCell>
                    <TableCell className="py-2.5">
                      <div className="flex justify-end">
                        <Skeleton className="size-7 rounded-md" />
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>

        {/* Pagination footer */}
        <div className="flex w-full flex-nowrap items-center justify-between gap-2 px-1">
          <div className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
            <Skeleton className="hidden h-4 w-20 rounded-md sm:block" />
            <Skeleton className="h-8 w-18 shrink-0 rounded-md" />
            <Skeleton className="ms-1.5 h-4 w-20 shrink-0 rounded-md sm:ms-2" />
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
            <Skeleton className="hidden size-8 rounded-md sm:block" />
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="size-8 rounded-md" />
            <Skeleton className="hidden size-8 rounded-md sm:block" />
          </div>
        </div>
      </div>
    </div>
  )
}
