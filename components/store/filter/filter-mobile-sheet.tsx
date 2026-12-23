/**
 * @file components/store/filter/filter-mobile-sheet.tsx
 * @role نافذة الفلاتر لشاشات الجوال: تفتح لوحة جانبية تحتوي على FilterSidebar.
 */
"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SlidersHorizontalIcon, XIcon } from "lucide-react"
import type { AppliedFilters, FilterFacets } from "@/lib/actions/store/filter"
import { FilterSidebar } from "./filter-sidebar"

interface FilterMobileSheetProps {
  locale: string
  facets: FilterFacets
  applied: AppliedFilters
}

export function FilterMobileSheet({
  locale,
  facets,
  applied,
}: FilterMobileSheetProps) {
  const t = useTranslations("FilterPage")
  const [open, setOpen] = React.useState(false)

  const activeCount = [
    applied.categorySlug,
    applied.brandSlug,
    applied.q,
    applied.inStock ? "1" : "",
    applied.featured ? "1" : "",
    applied.onSale ? "1" : "",
  ].filter(Boolean).length

  React.useEffect(() => {
    if (!open) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex h-9 items-center gap-2 rounded-lg border border-border/70 bg-card px-3 text-xs font-medium text-foreground transition-colors hover:bg-muted/60"
      >
        <SlidersHorizontalIcon aria-hidden="true" className="size-4" />
        <span>{t("FILTERS")}</span>
        {activeCount > 0 ? (
          <span className="rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
            {activeCount}
          </span>
        ) : null}
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t("FILTERS")}
          className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px]"
        >
          <button
            type="button"
            aria-label={t("CLOSE")}
            onClick={() => setOpen(false)}
            className="flex-1 cursor-default"
          />

          <div className="flex h-full w-80 max-w-[85vw] flex-col border-s border-border bg-background p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
              <h2 className="text-sm font-semibold text-foreground">
                {t("FILTERS")}
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t("CLOSE")}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <FilterSidebar
                locale={locale}
                facets={facets}
                applied={applied}
                onSelect={() => setOpen(false)}
              />
            </div>
          </div>
        </div>
      ) : null}
    </>
  )
}