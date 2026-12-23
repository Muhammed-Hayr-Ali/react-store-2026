/**
 * @file app/[locale]/(store)/filter/loading.tsx
 * @role هيكل تحميل (Skeleton) مطابق لتخطيط صفحة الفلترة وشبكة المنتجات (5 أعمدة على الديسكتوب).
 */
export default function FilterLoading() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 space-y-2">
        <div className="h-7 w-44 animate-pulse rounded-md bg-muted" />
        <div className="h-4 w-72 animate-pulse rounded-md bg-muted/70" />
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="hidden w-64 shrink-0 space-y-4 rounded-xl border border-border/60 bg-card p-4 lg:block">
          <div className="h-4 w-24 animate-pulse rounded bg-muted" />
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="h-7 w-full animate-pulse rounded-md bg-muted/70"
              />
            ))}
          </div>
          <div className="h-4 w-28 animate-pulse rounded bg-muted pt-2" />
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-7 w-full animate-pulse rounded-md bg-muted/70"
              />
            ))}
          </div>
        </aside>

        <div className="min-w-0 flex-1 space-y-5">
          <div className="h-24 w-full animate-pulse rounded-xl border border-border/60 bg-card" />

          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-xl border border-border/60 bg-card"
              >
                <div className="aspect-square w-full animate-pulse bg-muted/50" />
                <div className="space-y-2 p-3">
                  <div className="h-4 w-4/5 animate-pulse rounded bg-muted" />
                  <div className="h-4 w-1/2 animate-pulse rounded bg-muted/70" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}