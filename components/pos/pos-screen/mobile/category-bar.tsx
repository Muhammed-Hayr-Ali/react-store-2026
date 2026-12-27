"use client"

import { ChevronDown } from "lucide-react"
import { useTranslations } from "next-intl"

import type { Category } from "../shared/logic"
import {
  useCategoryNav,
  type CategoryNavOptions,
} from "../shared/use-category-nav"
import { Pill } from "./pill"

interface MobileCategoryBarProps extends CategoryNavOptions {
  rootCategories: Category[]
  hasSearch: boolean
}

const ROW =
  "flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"

export function MobileCategoryBar({
  rootCategories,
  hasSearch,
  ...options
}: MobileCategoryBarProps) {
  const t = useTranslations("POS")
  const { filter, onChange } = options
  const { label, rootId, children, selectRoot, selectAll } =
    useCategoryNav(options)

  return (
    <nav aria-label={t("CATEGORIES")} className="space-y-2">
      {/* One native picker, reachable with a thumb. */}
      <div className="flex gap-2 last:mb-2">
        <div className="relative min-w-0 flex-1">
          <select
            aria-label={t("CATEGORIES")}
            value={rootId ?? "all"}
            onChange={(event) => {
              const value = event.target.value
              if (value === "all") {
                onChange({ tab: value })
              } else selectRoot(value)
            }}
            className="h-11 w-full appearance-none rounded-xl border border-border/70 bg-background ps-3 pe-9 text-sm"
          >
            <option value="all">{t("ALL_PRODUCTS")}</option>
            {rootCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c)}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute inset-e-3 top-3.5 size-4 text-muted-foreground"
          />
        </div>
        {(hasSearch || filter.tab !== "all") && (
          <button
            type="button"
            onClick={selectAll}
            className="h-11 shrink-0 rounded-full border border-border/70 bg-background px-4 text-xs font-medium text-foreground transition-colors active:bg-muted"
          >
            {t("ALL_PRODUCTS")}
          </button>
        )}
      </div>

      {filter.tab === "category" && children.length > 0 && (
        <div className={ROW}>
          <Pill
            active={filter.childId === null}
            onClick={() => selectRoot(filter.rootId)}
          >
            {t("ALL_IN_CATEGORY")}
          </Pill>
          {children.map((c) => (
            <Pill
              key={c.id}
              active={filter.childId === c.id}
              onClick={() => onChange({ ...filter, childId: c.id })}
            >
              {label(c)}
            </Pill>
          ))}
        </div>
      )}
    </nav>
  )
}
