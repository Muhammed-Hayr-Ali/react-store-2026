/**
 * @file components/store/filter/filter-pagination.tsx
 * @role أزرار التنقل بين صفحات نتائج الفلترة مع الحفاظ على معاملات البحث الحالية.
 */
import Link from "next/link"
import { getTranslations } from "next-intl/server"
import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import {
  type AppliedFilters,
} from "@/lib/actions/store/filter"
import { buildFilterQueryString } from "@/lib/actions/store/filter/params"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface FilterPaginationProps {
  locale: string
  applied: AppliedFilters
  page: number
  hasNext: boolean
}

export async function FilterPagination({
  locale,
  applied,
  page,
  hasNext,
}: FilterPaginationProps) {
  if (page <= 1 && !hasNext) return null

  const t = await getTranslations({ locale, namespace: "FilterPage" })
  const basePath = `/${locale}${APP_ROUTES.FILTER ?? "/filter"}`

  const prevHref = `${basePath}${buildFilterQueryString(applied, {
    page: Math.max(1, page - 1),
  })}`
  const nextHref = `${basePath}${buildFilterQueryString(applied, {
    page: page + 1,
  })}`

  return (
    <nav
      aria-label={t("PAGINATION")}
      className="flex items-center justify-between gap-3 border-t border-border/60 pt-5"
    >
      {page > 1 ? (
        <Link
          href={prevHref}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/70 bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 sm:text-sm"
        >
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
          <span>{t("PREVIOUS")}</span>
        </Link>
      ) : (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/40 bg-muted/30 px-3.5 text-xs text-muted-foreground/60 sm:text-sm">
          <ChevronRightIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
          <span>{t("PREVIOUS")}</span>
        </span>
      )}

      <span className="text-xs font-medium text-muted-foreground sm:text-sm">
        {t("PAGE_NUMBER", { page })}
      </span>

      {hasNext ? (
        <Link
          href={nextHref}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/70 bg-card px-3.5 text-xs font-medium text-foreground transition-colors hover:bg-muted/60 sm:text-sm"
        >
          <span>{t("NEXT")}</span>
          <ChevronLeftIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
        </Link>
      ) : (
        <span className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-border/40 bg-muted/30 px-3.5 text-xs text-muted-foreground/60 sm:text-sm">
          <span>{t("NEXT")}</span>
          <ChevronLeftIcon
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
        </span>
      )}
    </nav>
  )
}