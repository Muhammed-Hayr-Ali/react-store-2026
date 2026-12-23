/**
 * @file components/store/filter/filter-view.tsx
 * @role المكوّن الرئيسي لصفحة الفلترة: يعرض الأخطاء، الفلاتر، شريط التحكم، وشبكة المنتجات.
 */
import { getTranslations } from "next-intl/server"
import type {
  GetFilteredProductsResult,
  ProductFilterInput,
} from "@/lib/actions/store/filter"
import { FilterActiveBar } from "./filter-active-bar"
import { FilterSidebar } from "./filter-sidebar"
import { FilterMobileSheet } from "./filter-mobile-sheet"
import { FilterResultsGrid } from "./filter-results-grid"
import { FilterPagination } from "./filter-pagination"

interface FilterCatalogViewProps {
  locale: string
  initialInput: ProductFilterInput
  result: GetFilteredProductsResult
}

const FILTER_ERROR_KEYS = [
  "INVALID_FILTER_INPUT",
  "GET_FILTERED_PRODUCTS_ERROR",
  "GET_FILTERED_FACETS_ERROR",
  "GET_FILTER_FACETS_ERROR",
] as const

export async function FilterCatalogView({
  locale,
  initialInput,
  result,
}: FilterCatalogViewProps) {
  const tPage = await getTranslations({ locale, namespace: "FilterPage" })
  const tErrors = await getTranslations({ locale, namespace: "FilterErrors" })

  if (!result.success) {
    const errorKey = FILTER_ERROR_KEYS.includes(
      result.error as (typeof FILTER_ERROR_KEYS)[number]
    )
      ? result.error === "GET_FILTERED_FACETS_ERROR"
        ? "GET_FILTER_FACETS_ERROR"
        : result.error
      : "GET_FILTERED_PRODUCTS_ERROR"

    return (
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="rounded-xl border border-border/60 bg-muted/20 p-6 text-center">
          <h1 className="text-lg font-semibold text-foreground">
            {tPage("META_TITLE")}
          </h1>
          <p className="mt-2 text-xs text-muted-foreground sm:text-sm">
            {tErrors(errorKey as "INVALID_FILTER_INPUT" | "GET_FILTERED_PRODUCTS_ERROR" | "GET_FILTER_FACETS_ERROR")}
          </p>
        </div>
      </section>
    )
  }

  const { products, facets, applied, hasNext, page } = result.data

  return (
    <section className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {tPage("TITLE")}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {tPage("SUBTITLE")}
          </p>
        </div>

        <div className="lg:hidden">
          <FilterMobileSheet
            locale={locale}
            facets={facets}
            applied={applied}
          />
        </div>
      </div>

      <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside className="hidden w-64 shrink-0 lg:block">
          <FilterSidebar
            locale={locale}
            facets={facets}
            applied={applied}
          />
        </aside>

        <div className="min-w-0 flex-1 space-y-5">
          <FilterActiveBar
            locale={locale}
            facets={facets}
            applied={applied}
            initialInput={initialInput}
          />

          <FilterResultsGrid
            locale={locale}
            products={products}
            applied={applied}
          />

          <FilterPagination
            locale={locale}
            applied={applied}
            page={page}
            hasNext={hasNext}
          />
        </div>
      </div>
    </section>
  )
}