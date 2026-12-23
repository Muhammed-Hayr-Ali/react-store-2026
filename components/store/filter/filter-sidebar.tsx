/**
 * @file components/store/filter/filter-sidebar.tsx
 * @role الشريط الجانبي لصفحة الفلترة: عرض التصنيفات والعلامات التجارية المفعّلة مع التحديد النشط.
 */
import Link from "next/link"
import { getTranslations } from "next-intl/server"
import {
  type AppliedFilters,
  type FilterFacets,
} from "@/lib/actions/store/filter"
import { buildFilterQueryString } from "@/lib/actions/store/filter/params"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface FilterSidebarProps {
  locale: string
  facets: FilterFacets
  applied: AppliedFilters
  onSelect?: () => void
}

function getLocalizedLabel(
  name: string,
  nameAr: string | null,
  locale: string
): string {
  if (locale.startsWith("ar") && nameAr?.trim()) {
    return nameAr.trim()
  }
  return name
}

export async function FilterSidebar({
  locale,
  facets,
  applied,
  onSelect,
}: FilterSidebarProps) {
  const t = await getTranslations({ locale, namespace: "FilterPage" })
  const basePath = `/${locale}${APP_ROUTES.FILTER ?? "/filter"}`

  const buildHref = (overrides: Parameters<typeof buildFilterQueryString>[1]) =>
    `${basePath}${buildFilterQueryString(applied, { ...overrides, page: 1 })}`

  return (
    <div className="space-y-6 rounded-xl border border-border/60 bg-card p-4">
      <div>
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-foreground uppercase">
            {t("CATEGORIES")}
          </h2>
          {applied.categorySlug ? (
            <Link
              href={buildHref({ categorySlug: undefined })}
              onClick={onSelect}
              className="text-[11px] text-primary hover:underline"
            >
              {t("CLEAR")}
            </Link>
          ) : null}
        </div>

        <ul className="space-y-1">
          {facets.categories.map((category) => {
            const isActive = applied.categorySlug === category.slug
            const label = getLocalizedLabel(category.name, category.name_ar, locale)

            return (
              <li key={category.id}>
                <Link
                  href={buildHref({
                    categorySlug: isActive ? undefined : category.slug,
                  })}
                  onClick={onSelect}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors sm:text-sm ${
                    isActive
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="border-t border-border/60 pt-5">
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-xs font-semibold tracking-wide text-foreground uppercase">
            {t("BRANDS")}
          </h2>
          {applied.brandSlug ? (
            <Link
              href={buildHref({ brandSlug: undefined })}
              onClick={onSelect}
              className="text-[11px] text-primary hover:underline"
            >
              {t("CLEAR")}
            </Link>
          ) : null}
        </div>

        <ul className="space-y-1">
          {facets.brands.map((brand) => {
            const isActive = applied.brandSlug === brand.slug
            const label = getLocalizedLabel(brand.name, brand.name_ar, locale)

            return (
              <li key={brand.id}>
                <Link
                  href={buildHref({
                    brandSlug: isActive ? undefined : brand.slug,
                  })}
                  onClick={onSelect}
                  aria-current={isActive ? "page" : undefined}
                  className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition-colors sm:text-sm ${
                    isActive
                      ? "bg-primary/10 font-medium text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  }`}
                >
                  <span className="truncate">{label}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}