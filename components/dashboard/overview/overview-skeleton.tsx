/**
 * @file components/dashboard/overview/overview-skeleton.tsx
 * @role Loading skeleton matching the exact layout of OverviewClient (Admin & User dashboard sections).
 */

import { Skeleton } from "@/components/ui/skeleton"

export function OverviewSkeleton() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-2 py-4 md:px-4 md:py-6">
      {/* ===================================================================
          1. قسم الإدارة (Admin Section)
         =================================================================== */}
      <section className="space-y-4">
        {/* الترويسة */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
          <div className="space-y-1.5">
            <Skeleton className="h-6 w-44" />
            <Skeleton className="h-3.5 w-64" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>

        {/* Row 1: 3 بطاقات KPI (الطلبات مع الملغاة، المبيعات، تذاكر الدعم) */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {/* بطاقة الطلبات */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-8 rounded-lg" />
            </div>

            <div className="space-y-1.5">
              <Skeleton className="h-7 w-24" />
              <Skeleton className="h-3.5 w-32" />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="ms-auto h-3.5 w-20" />
            </div>
          </div>

          {/* بطاقة المبيعات */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-28" />
              <Skeleton className="size-8 rounded-lg" />
            </div>

            <div className="space-y-1.5">
              <Skeleton className="h-7 w-32" />
              <Skeleton className="h-4 w-24" />
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <Skeleton className="h-5 w-24 rounded-full" />
              <Skeleton className="h-3.5 w-28" />
            </div>
          </div>

          {/* بطاقة تذاكر الدعم */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="size-8 rounded-lg" />
            </div>

            <div className="space-y-1.5">
              <Skeleton className="h-7 w-20" />
              <Skeleton className="h-3.5 w-32" />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="ms-auto h-3.5 w-16" />
            </div>
          </div>
        </div>

        {/* Row 2: مخطط المبيعات 30 يوم + مخطط سعر الصرف */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* بطاقة المبيعات 30 يوم */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <Skeleton className="h-3.5 w-32" />
                <div className="flex items-center gap-3">
                  <Skeleton className="h-6 w-24" />
                  <Skeleton className="h-6 w-28" />
                </div>
                <Skeleton className="h-3 w-48" />
              </div>
              <Skeleton className="h-8 w-16 rounded-lg" />
            </div>
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>

          {/* بطاقة سعر الصرف */}
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <Skeleton className="h-3.5 w-32" />
                  <Skeleton className="h-7 w-28" />
                </div>
                <Skeleton className="h-7 w-20 rounded-md" />
              </div>

              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3.5 w-24" />
                </div>
                <Skeleton className="h-3.5 w-28" />
              </div>
            </div>
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>
        </div>

        {/* Row 3: أحدث طلبات المتجر */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3.5 w-16" />
          </div>

          <div className="space-y-3">
            {/* ترويسة الجدول */}
            <div className="grid grid-cols-4 border-b border-border/70 pb-2 md:grid-cols-5">
              <Skeleton className="h-3 w-16" />
              <Skeleton className="hidden h-3 w-14 md:block" />
              <Skeleton className="h-3 w-14" />
              <Skeleton className="mx-auto h-3 w-14 md:mx-0" />
              <Skeleton className="ms-auto h-3 w-14" />
            </div>

            {/* صفوف الجدول */}
            <div className="divide-y divide-border/50">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-4 items-center py-2.5 md:grid-cols-5"
                >
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="hidden size-8 shrink-0 rounded-full md:block" />
                    <div className="space-y-1">
                      <Skeleton className="h-3.5 w-24" />
                      <Skeleton className="h-2.5 w-16" />
                    </div>
                  </div>
                  <Skeleton className="hidden h-3.5 w-16 md:block" />
                  <Skeleton className="h-3.5 w-16" />
                  <div className="flex justify-center md:justify-start">
                    <Skeleton className="size-2.5 rounded-full md:hidden" />
                    <Skeleton className="hidden h-5 w-20 rounded-full md:block" />
                  </div>
                  <Skeleton className="ms-auto h-3 w-20" />
                </div>
              ))}
            </div>

            {/* دليل ألوان الحالات */}
            <div className="flex flex-wrap items-center gap-4 border-t border-border/50 pt-2.5">
              {Array.from({ length: 5 }).map((_, idx) => (
                <div key={idx} className="flex items-center gap-1.5">
                  <Skeleton className="size-2 rounded-full" />
                  <Skeleton className="h-3 w-14" />
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Row 4: 4 بطاقات إضافية (التقييمات، المخزون، المستخدمين، التحصيل) */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="size-7 rounded-lg" />
              </div>
              <div className="space-y-2">
                <Skeleton className="h-7 w-20" />
                <Skeleton className="h-3 w-32" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ===================================================================
          2. قسم نظرة عامة لحساب المستخدم (User Section)
         =================================================================== */}
      <section className="space-y-4">
        <div className="space-y-1.5 border-b border-border/40 pb-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-3.5 w-60" />
        </div>

        {/* 4 بطاقات المستخدم */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="flex flex-col justify-between gap-4 rounded-xl border border-border bg-card p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="size-4 rounded" />
              </div>
              <Skeleton className="h-7 w-16" />
            </div>
          ))}
        </div>

        {/* أحدث النشاطات */}
        <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3.5 w-16" />
          </div>
          <div className="divide-y divide-border/60">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-2 py-2.5"
              >
                <div className="flex items-center gap-3">
                  <Skeleton className="h-3.5 w-20" />
                  <Skeleton className="h-3 w-28" />
                </div>
                <div className="flex items-center gap-2.5">
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-3.5 w-16" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}