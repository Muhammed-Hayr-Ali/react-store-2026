/**
 * @file components/store/filter/filter-results-grid.tsx
 * @role شبكة عرض المنتجات المفلترة وحالة عدم وجود نتائج.
 */
import Link from "next/link"
import { getTranslations } from "next-intl/server"
import type { AppliedFilters, FilterProduct } from "@/lib/actions/store/filter"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { FilterProductCard } from "./filter-product-card"


interface FilterResultsGridProps {
  locale: string
  products: FilterProduct[]
  applied: AppliedFilters
}

export async function FilterResultsGrid({
  locale,
  products,
  applied,
}: FilterResultsGridProps) {
  const t = await getTranslations({ locale, namespace: "FilterPage" })
  const basePath = `/${locale}${APP_ROUTES.FILTER ?? "/filter"}`

  if (products.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border/80 bg-muted/20 px-6 py-12 text-center">
        <p className="text-sm font-medium text-foreground">
          {t("NO_RESULTS_TITLE")}
        </p>
        <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
          {t("NO_RESULTS_DESCRIPTION")}
        </p>
        <Link
          href={basePath}
          className="mt-4 inline-flex h-9 items-center rounded-lg bg-primary px-4 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90 sm:text-sm"
        >
          {t("CLEAR_ALL")}
        </Link>
      </div>
    )
  }

  void applied

  return (
    <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
      {products.map((product) => (
        <FilterProductCard
          key={product.id}
          locale={locale}
          product={product}
        />
      ))}
    </ul>
  )
}