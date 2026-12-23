/**
 * @file components/store/filter/filter-active-bar.tsx
 * @role شريط التحكم والفلاتر النشطة: بحث سريع، ترتيب، مفاتيح التوفر/المميزة/العروض، وشرائح إزالة الفلاتر.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { SearchIcon, XIcon } from "lucide-react"
import {
  type AppliedFilters,
  type FilterFacets,
  type FilterSortOption,
  type ProductFilterInput,
} from "@/lib/actions/store/filter"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { buildFilterQueryString } from "@/lib/actions/store/filter/params"

interface FilterActiveBarProps {
  locale: string
  facets: FilterFacets
  applied: AppliedFilters
  initialInput: ProductFilterInput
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

interface FilterSearchFormProps {
  key?: string
  initialQuery: string
  placeholder: string
  clearLabel: string
  onSubmitQuery: (query: string) => void
  onClearQuery: () => void
}

function FilterSearchForm({
  initialQuery,
  placeholder,
  clearLabel,
  onSubmitQuery,
  onClearQuery,
}: FilterSearchFormProps) {
  const [searchValue, setSearchValue] = React.useState(initialQuery)

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    onSubmitQuery(searchValue.trim())
  }

  return (
    <form onSubmit={handleSubmit} className="relative flex-1">
      <SearchIcon
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 size-4 -translate-y-1/2 text-muted-foreground start-3"
      />
      <input
        type="search"
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-lg border border-border/70 bg-background pe-9 ps-9 text-xs text-foreground outline-none transition-colors placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
      />
      {searchValue ? (
        <button
          type="button"
          onClick={() => {
            setSearchValue("")
            onClearQuery()
          }}
          aria-label={clearLabel}
          className="absolute top-1/2 -translate-y-1/2 rounded-sm p-1 text-muted-foreground hover:text-foreground end-1.5"
        >
          <XIcon className="size-3.5" />
        </button>
      ) : null}
    </form>
  )
}

export function FilterActiveBar({
  locale,
  facets,
  applied,
  initialInput,
}: FilterActiveBarProps) {
  const t = useTranslations("FilterPage")
  const router = useRouter()
  const [isPending, startTransition] = React.useTransition()

  const basePath = `/${locale}${APP_ROUTES.FILTER ?? "/filter"}`

  const pushFilters = (overrides: Partial<ProductFilterInput>) => {
    const qs = buildFilterQueryString(applied, { ...overrides, page: 1 })
    startTransition(() => {
      router.replace(`${basePath}${qs}`, { scroll: false })
    })
  }

  const selectedCategory = applied.categorySlug
    ? facets.categories.find((c) => c.slug === applied.categorySlug)
    : undefined
  const selectedBrand = applied.brandSlug
    ? facets.brands.find((b) => b.slug === applied.brandSlug)
    : undefined

  const chips: Array<{
    key: string
    label: string
    onRemoveHref: string
  }> = []

  if (applied.q) {
    chips.push({
      key: "q",
      label: `${t("SEARCH")}: ${applied.q}`,
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { q: undefined, page: 1 })}`,
    })
  }

  if (selectedCategory) {
    chips.push({
      key: "category",
      label: getLocalizedLabel(
        selectedCategory.name,
        selectedCategory.name_ar,
        locale
      ),
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { categorySlug: undefined, page: 1 })}`,
    })
  }

  if (selectedBrand) {
    chips.push({
      key: "brand",
      label: getLocalizedLabel(selectedBrand.name, selectedBrand.name_ar, locale),
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { brandSlug: undefined, page: 1 })}`,
    })
  }

  if (applied.inStock) {
    chips.push({
      key: "inStock",
      label: t("IN_STOCK"),
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { inStock: false, page: 1 })}`,
    })
  }

  if (applied.featured) {
    chips.push({
      key: "featured",
      label: t("FEATURED"),
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { featured: false, page: 1 })}`,
    })
  }

  if (applied.onSale) {
    chips.push({
      key: "onSale",
      label: t("ON_SALE"),
      onRemoveHref: `${basePath}${buildFilterQueryString(applied, { onSale: false, page: 1 })}`,
    })
  }

  void initialInput

  return (
    <div
      aria-busy={isPending}
      className="space-y-3 rounded-xl border border-border/60 bg-card p-3.5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <FilterSearchForm
          key={applied.q}
          initialQuery={applied.q}
          placeholder={t("SEARCH_PLACEHOLDER")}
          clearLabel={t("CLEAR")}
          onSubmitQuery={(trimmed) => pushFilters({ q: trimmed || undefined })}
          onClearQuery={() => pushFilters({ q: undefined })}
        />

        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="filter-sort">
            {t("SORT_BY")}
          </label>
          <select
            id="filter-sort"
            value={applied.sort}
            onChange={(e) =>
              pushFilters({ sort: e.target.value as FilterSortOption })
            }
            className="h-9 rounded-lg border border-border/70 bg-background px-3 text-xs font-medium text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-sm"
          >
            <option value="newest">{t("SORT_NEWEST")}</option>
            <option value="featured">{t("SORT_FEATURED")}</option>
            <option value="price_asc">{t("SORT_PRICE_ASC")}</option>
            <option value="price_desc">{t("SORT_PRICE_DESC")}</option>
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/50 pt-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "inStock", active: applied.inStock, label: t("IN_STOCK") },
              { key: "featured", active: applied.featured, label: t("FEATURED") },
              { key: "onSale", active: applied.onSale, label: t("ON_SALE") },
            ] as const
          ).map((toggle) => (
            <button
              key={toggle.key}
              type="button"
              aria-pressed={toggle.active}
              onClick={() => pushFilters({ [toggle.key]: !toggle.active })}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                toggle.active
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-border/70 bg-background text-muted-foreground hover:text-foreground"
              }`}
            >
              {toggle.label}
            </button>
          ))}
        </div>

        {chips.length > 0 ? (
          <Link
            href={basePath}
            className="text-xs font-medium text-primary hover:underline"
          >
            {t("CLEAR_ALL")}
          </Link>
        ) : null}
      </div>

      {chips.length > 0 ? (
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          {chips.map((chip) => (
            <Link
              key={chip.key}
              href={chip.onRemoveHref}
              className="inline-flex items-center gap-1.5 rounded-md border border-border/70 bg-muted/40 px-2.5 py-1 text-xs text-foreground transition-colors hover:bg-muted"
            >
              <span className="max-w-44 truncate">{chip.label}</span>
              <XIcon aria-hidden="true" className="size-3 text-muted-foreground" />
            </Link>
          ))}
        </div>
      ) : null}
    </div>
  )
}