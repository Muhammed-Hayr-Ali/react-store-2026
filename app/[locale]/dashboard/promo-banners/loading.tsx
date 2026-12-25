/**
 * @file app/[locale]/dashboard/promo-banners/loading.tsx
 * @role Loading skeleton for admin promo banners management page matching the summary cards, rounded-full filter bar, and table structure.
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

export default function Loading() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse space-y-6 px-2 py-4 md:px-4 md:py-6">
      {/* ترويسة الصفحة */}
      <header className="flex items-center gap-2 border-b border-border/40 pb-4">
        <Skeleton className="size-7 shrink-0 rounded-lg" />
        <div className="min-w-0 space-y-1.5">
          <Skeleton className="h-6 w-44 rounded-md sm:h-7" />
          <Skeleton className="h-3.5 w-80 max-w-full rounded-md sm:h-4" />
        </div>
      </header>

      {/* بطاقات الملخص الخمس مع سطر النقطة التوضيحية السفلي */}
      <div className="hidden sm:grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          <div
            key={index}
            className="flex flex-col justify-between rounded-xl border border-border bg-card px-3 py-2.5 shadow-xs sm:px-4 sm:py-3"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 space-y-0.5 sm:space-y-1">
                <Skeleton className="h-2.5 w-16 rounded-md sm:h-3 sm:w-20" />
                <Skeleton className="h-5 w-8 rounded-md sm:h-6 sm:w-12" />
              </div>
              <Skeleton className="size-7 shrink-0 rounded-lg sm:size-8" />
            </div>
            <div className="mt-3 flex items-center gap-1.5 border-t border-border/50 pt-2">
              <Skeleton className="size-2 rounded-full" />
              <Skeleton className="h-2.5 w-24 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      {/* شريط البحث والفلترة الدائري وإدارة الأعمدة وزر الإنشاء */}
      <div className="flex flex-nowrap items-center gap-2">
        <Skeleton className="h-8 min-w-0 flex-1 rounded-md" />
        <div className="flex shrink-0 items-center gap-2">
          <Skeleton className="size-8 rounded-md sm:hidden" />
          <div className="hidden h-8 shrink-0 items-center gap-1 rounded-full border border-input bg-background p-0.5 sm:inline-flex">
            <Skeleton className="h-full w-14 rounded-full" />
            <Skeleton className="h-full w-16 rounded-full" />
            <Skeleton className="h-full w-18 rounded-full" />
            <Skeleton className="h-full w-16 rounded-full" />
            <Skeleton className="h-full w-18 rounded-full" />
          </div>
          <Skeleton className="size-8 shrink-0 rounded-md" />
          <Skeleton className="size-8 shrink-0 rounded-md sm:w-28" />
        </div>
      </div>

      {/* هيكل الجدول */}
      <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table className="w-full">
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead className="w-[32%]">
                  <Skeleton className="h-4 w-24 rounded-md" />
                </TableHead>
                <TableHead>
                  <Skeleton className="h-4 w-16 rounded-md" />
                </TableHead>
                <TableHead>
                  <Skeleton className="h-4 w-24 rounded-md" />
                </TableHead>
                <TableHead>
                  <Skeleton className="h-4 w-16 rounded-md" />
                </TableHead>
                <TableHead>
                  <Skeleton className="h-4 w-24 rounded-md" />
                </TableHead>
                <TableHead className="text-end">
                  <div className="flex justify-end">
                    <Skeleton className="h-4 w-8 rounded-md" />
                  </div>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {Array.from({ length: 7 }, (_, index) => (
                <TableRow key={index}>
                  <TableCell className="py-2.5">
                    <div className="flex items-center gap-2.5">
                      <Skeleton className="size-7 shrink-0 rounded-lg" />
                      <div className="min-w-0 space-y-1">
                        <Skeleton className="h-3.5 w-32 max-w-full rounded-md" />
                        <Skeleton className="h-3 w-24 max-w-full rounded-md" />
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5">
                    <Skeleton className="h-5 w-9 rounded-md" />
                  </TableCell>
                  <TableCell className="py-2.5">
                    <div className="flex items-center gap-1.5">
                      <Skeleton className="size-3.5 shrink-0 rounded-sm" />
                      <Skeleton className="h-3.5 w-36 rounded-md" />
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5">
                    <Skeleton className="h-5 w-18 rounded-full" />
                  </TableCell>
                  <TableCell className="py-2.5">
                    <div className="space-y-1">
                      <Skeleton className="h-3.5 w-24 rounded-md" />
                      <Skeleton className="h-3 w-28 rounded-md" />
                    </div>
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

      {/* شريط ترقيم الصفحات السفلي */}
      <div className="flex w-full flex-nowrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
          <Skeleton className="hidden h-4 w-20 rounded-md sm:block" />
          <Skeleton className="h-8 w-18 shrink-0 rounded-md" />
          <Skeleton className="ms-1.5 h-4 w-24 shrink-0 rounded-md sm:ms-2" />
        </div>
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Skeleton className="hidden size-8 rounded-md sm:block" />
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="size-8 rounded-md" />
          <Skeleton className="hidden size-8 rounded-md sm:block" />
        </div>
      </div>
    </div>
  )
}