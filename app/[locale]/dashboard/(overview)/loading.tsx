/**
 * @file /dashboard/loading.tsx
 * @role Loading skeleton mirroring the layout of Overview (Admin & User dashboard sections).
 */

import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

const CARD = "rounded-xl border border-border bg-card p-4 shadow-xs"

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

/** Orders and support tickets cards share the same structure. */
function KpiCard() {
  return (
    <div className={cn("flex h-full flex-col justify-between gap-3", CARD)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs">
          <Text className="w-24" />
        </span>
        <Skeleton className="size-8 rounded-lg" />
      </div>

      <div className="space-y-1">
        <div className="text-2xl">
          <Text className="w-14" />
        </div>
        <p className="text-xs">
          <Text className="w-36" />
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <Skeleton className="h-5 w-20 rounded-full" />
        <Skeleton className="h-5 w-20 rounded-full" />
        <span className="ms-auto text-[11px]">
          <Text className="w-16" />
        </span>
      </div>
    </div>
  )
}

/** Reviews and total users cards share the same structure. */
function CountCard() {
  return (
    <div className={cn("flex h-full flex-col justify-between gap-3", CARD)}>
      <div className="flex items-center justify-between">
        <span className="text-xs">
          <Text className="w-28" />
        </span>
        <Skeleton className="size-7 rounded-lg" />
      </div>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xl">
          <Text className="w-10" />
        </span>
        <span className="text-[11px]">
          <Text className="w-24" />
        </span>
      </div>
    </div>
  )
}

export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 px-2 py-4 md:px-4 md:py-6">
      {/* Admin section */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/40 pb-3">
          <div>
            <h1 className="text-xl">
              <Text className="w-44" />
            </h1>
            <p className="text-xs">
              <Text className="w-64" />
            </p>
          </div>
          <Skeleton className="h-8 w-32 rounded-md" />
        </div>

        {/* Row 1: orders, monthly sales, support tickets */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <KpiCard />

          <div className={cn("flex h-full flex-col justify-between gap-3", CARD)}>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs">
                <Text className="w-28" />
              </span>
              <Skeleton className="size-8 rounded-lg" />
            </div>
            <div className="space-y-1">
              <div className="text-xl">
                <Text className="w-32" />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <Skeleton className="h-5 w-28 rounded-full" />
              <span className="text-[11px]">
                <Text className="w-32" />
              </span>
            </div>
          </div>

          <KpiCard />
        </div>

        {/* Row 2: 30-day sales chart and exchange rate chart */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className={cn("flex h-full flex-col justify-between gap-4", CARD)}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1">
                <span className="text-xs">
                  <Text className="w-32" />
                </span>
                <div className="flex flex-wrap items-center gap-3 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <Skeleton className="size-2.5 rounded-full" />
                    <span className="text-lg">
                      <Text className="w-28" />
                    </span>
                  </div>
                </div>
                <p className="text-[11px]">
                  <Text className="w-48" />
                </p>
              </div>
              {/* Bar / area toggle */}
              <div className="inline-flex items-center rounded-lg border border-border/70 bg-muted/40 p-0.5">
                <Skeleton className="size-7 rounded-md" />
                <div className="size-7" />
              </div>
            </div>
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>

          <div className={cn("flex h-full flex-col justify-between gap-3", CARD)}>
            <div className="space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1">
                  <span className="text-xs">
                    <Text className="w-32" />
                  </span>
                  <div className="flex items-baseline gap-2">
                    <span className="text-xl">
                      <Text className="w-16" />
                    </span>
                    <span className="text-xs">
                      <Text className="w-10" />
                    </span>
                  </div>
                </div>
                <Skeleton className="h-7 w-24 rounded-md" />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px]">
                <div className="flex flex-wrap items-center gap-3">
                  {Array.from({ length: 2 }, (_, index) => (
                    <span key={index} className="inline-flex items-center gap-1">
                      <Skeleton className="size-2 rounded-full" />
                      <Text className="w-20" />
                    </span>
                  ))}
                </div>
                <span>
                  <Text className="w-32" />
                </span>
              </div>
            </div>
            <Skeleton className="h-44 w-full rounded-lg" />
          </div>
        </div>

        {/* Row 3: recent store orders */}
        <div className="grid grid-cols-1 gap-4">
          <div className={cn("flex flex-col justify-between", CARD)}>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm">
                <Text className="w-36" />
              </h2>
              <span className="text-xs">
                <Text className="w-16" />
              </span>
            </div>

            <div className="space-y-3">
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-start text-xs">
                  <thead>
                    <tr className="border-b border-border/70 text-[11px]">
                      <th className="py-2 pe-2 text-start">
                        <Text className="w-14" />
                      </th>
                      <th className="hidden px-2 py-2 text-start md:table-cell">
                        <Text className="w-12" />
                      </th>
                      <th className="px-2 py-2 text-start">
                        <Text className="w-12" />
                      </th>
                      <th className="px-2 py-2 text-center md:text-start">
                        <Text className="w-10" />
                      </th>
                      <th className="py-2 ps-2 text-end">
                        <Text className="w-12" />
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {Array.from({ length: 5 }, (_, index) => (
                      <tr key={index}>
                        <td className="py-2.5 pe-2">
                          <div className="flex items-center gap-2.5">
                            <div className="hidden md:block">
                              <Skeleton className="size-8 rounded-[50%] corner-squircle" />
                            </div>
                            <div className="min-w-0">
                              <div>
                                <Text className="w-24" />
                              </div>
                              <div className="text-[10px]">
                                <Text className="w-16" />
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="hidden px-2 py-2.5 whitespace-nowrap md:table-cell">
                          <Text className="w-16" />
                        </td>
                        <td className="px-2 py-2.5 whitespace-nowrap">
                          <Text className="w-16" />
                        </td>
                        <td className="px-2 py-2.5 text-center whitespace-nowrap md:text-start">
                          <span className="inline-block size-2.5 animate-pulse rounded-full bg-muted md:hidden" />
                          <span className="hidden h-5 w-20 animate-pulse rounded-full bg-muted align-middle md:inline-block" />
                        </td>
                        <td className="py-2.5 ps-2 text-end text-[10px] whitespace-nowrap md:text-[11px]">
                          <Text className="w-16 md:w-24" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Status legend */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-2.5 text-[11px]">
                {Array.from({ length: 5 }, (_, index) => (
                  <div key={index} className="inline-flex items-center gap-1.5">
                    <Skeleton className="size-2 rounded-full" />
                    <span>
                      <Text className="w-12" />
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Row 4: reviews, low stock, users, collection */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <CountCard />

          <div className={cn("flex flex-col justify-between gap-2", CARD)}>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs">
                <Skeleton className="size-4 rounded" />
                <span>
                  <Text className="w-24" />
                </span>
              </div>
              <Skeleton className="h-5 w-7 rounded-full" />
            </div>
            <ul className="divide-y divide-border/50 text-xs">
              {Array.from({ length: 3 }, (_, index) => (
                <li
                  key={index}
                  className="flex items-center justify-between gap-2 py-1.5"
                >
                  <span>
                    <Text className="w-24" />
                  </span>
                  <Skeleton className="h-5 w-16 shrink-0 rounded-full" />
                </li>
              ))}
            </ul>
          </div>

          <CountCard />

          <div className={cn("flex flex-col justify-between gap-2", CARD)}>
            <div className="flex items-center justify-between">
              <span className="text-xs">
                <Text className="w-28" />
              </span>
              <Skeleton className="size-7 rounded-lg" />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl">
                <Text className="w-12" />
              </span>
              <span className="text-[11px]">
                <Text className="w-24" />
              </span>
            </div>
            <div className="text-[11px]">
              <Text className="w-40" />
            </div>
          </div>
        </div>
      </section>

      {/* User section */}
      <section className="space-y-4">
        <div className="border-b border-border/40 pb-3">
          <h2 className="text-xl">
            <Text className="w-40" />
          </h2>
          <p className="text-xs">
            <Text className="w-60" />
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className={cn("flex flex-col justify-between gap-4", CARD)}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs">
                  <Text className="w-24" />
                </span>
                <Skeleton className="size-4 rounded" />
              </div>
              <span className="text-2xl">
                <Text className="w-10" />
              </span>
            </div>
          ))}
        </div>

        <div>
          <div className={CARD}>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm">
                <Text className="w-32" />
              </h3>
              <span className="text-xs">
                <Text className="w-16" />
              </span>
            </div>
            <div className="divide-y divide-border/60">
              {Array.from({ length: 3 }, (_, index) => (
                <div
                  key={index}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span>
                      <Text className="w-20" />
                    </span>
                    <span>
                      <Text className="w-28" />
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="h-5 w-16 rounded-full" />
                    <span>
                      <Text className="w-16" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
