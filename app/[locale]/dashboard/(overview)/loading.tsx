import { Skeleton } from "@/components/ui/skeleton"

export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl animate-pulse space-y-8 px-2 py-4 md:px-4 md:py-6">
      {/* 1. قسم الإدارة */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
          <div>
            <Skeleton className="h-7 w-48 rounded-md" />
            <Skeleton className="mt-1.5 h-4 w-72 max-w-full rounded-md" />
          </div>
          <Skeleton className="h-8 w-28 rounded-md" />
        </div>

        {/* مخطط 30 يوماً + بطاقتان فوق بعضهما */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="flex h-64 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs lg:col-span-8">
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1.5">
                <Skeleton className="h-3.5 w-32 rounded-md" />
                <Skeleton className="h-6 w-36 rounded-md" />
                <Skeleton className="h-3 w-48 rounded-md" />
              </div>
              <Skeleton className="h-9 w-28 rounded-lg" />
            </div>
            <div className="flex h-32 items-end gap-1 pt-2">
              {Array.from({ length: 18 }).map((_, idx) => (
                <Skeleton
                  key={idx}
                  className="flex-1 rounded-t-sm"
                  style={{ height: `${25 + ((idx * 17) % 70)}%` }}
                />
              ))}
            </div>
            <div className="flex justify-between">
              <Skeleton className="h-3 w-12 rounded-md" />
              <Skeleton className="h-3 w-12 rounded-md" />
              <Skeleton className="h-3 w-12 rounded-md" />
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:col-span-4">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="flex flex-1 flex-col justify-between gap-2 rounded-xl border border-border bg-card p-3.5 shadow-xs"
              >
                <div className="flex items-center justify-between">
                  <Skeleton className="h-3.5 w-28 rounded-md" />
                  <Skeleton className="size-7 rounded-lg" />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <Skeleton className="h-6 w-14 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* أحدث طلبات المتجر + المخزون وأسعار الصرف */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="h-64 rounded-xl border border-border bg-card p-4 shadow-xs lg:col-span-2" />
          <div className="space-y-4">
            <div className="h-36 rounded-xl border border-border bg-card p-4 shadow-xs" />
            <div className="h-28 rounded-xl border border-border bg-card p-4 shadow-xs" />
          </div>
        </div>
      </div>

      {/* 2. قسم نظرة عامة لحساب المستخدم */}
      <div className="space-y-4">
        <div className="border-b border-border/40 pb-3">
          <Skeleton className="h-6 w-44 rounded-md" />
          <Skeleton className="mt-1.5 h-3.5 w-64 max-w-full rounded-md" />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex h-24 flex-col justify-between rounded-xl border border-border bg-card p-4 shadow-xs"
            >
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-24 rounded-md" />
                <Skeleton className="size-4 rounded-sm" />
              </div>
              <Skeleton className="h-7 w-16 rounded-md" />
            </div>
          ))}
        </div>

        <div className="h-44 rounded-xl border border-border bg-card p-4 shadow-xs" />
      </div>
    </div>
  )
}
