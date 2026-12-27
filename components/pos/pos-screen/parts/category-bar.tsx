"use client"

import { ChevronDown } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import type { Category } from "../lib/types"
import { Pill } from "./pill"

export type Filter =
  | { tab: "all" }
  | { tab: "category"; rootId: string; childId: string | null }
  | { tab: "inactive" }

interface CategoryBarProps {
  categories: Category[]
  rootCategories: Category[]
  filter: Filter
  showInactive: boolean
  onChange: (filter: Filter) => void
}

const ROW =
  "flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"

export function CategoryBar({
  categories,
  rootCategories,
  filter,
  showInactive,
  onChange,
}: CategoryBarProps) {
  const t = useTranslations("POS")
  const arabic = useLocale().startsWith("ar")
  const label = (c: Category) => (arabic ? c.nameAr : c.nameEn)

  const rootId = filter.tab === "category" ? filter.rootId : null
  const children = categories.filter(
    (c) => rootId !== null && c.parentId === rootId
  )
  const selectRoot = (id: string) =>
    onChange({ tab: "category", rootId: id, childId: null })

  return (
    <nav aria-label={t("CATEGORIES")} className="space-y-2">
      {/* Mobile: one native picker, reachable with a thumb. */}
      <div className="flex gap-2 lg:hidden">
        <div className="relative min-w-0 flex-1">
          <select
            aria-label={t("CATEGORIES")}
            value={
              filter.tab === "inactive" ? "inactive" : (rootId ?? "all")
            }
            onChange={(event) => {
              const value = event.target.value
              if (value === "all" || value === "inactive") {
                onChange({ tab: value })
              } else selectRoot(value)
            }}
            className="h-11 w-full appearance-none rounded-xl border bg-background ps-3 pe-9 text-base"
          >
            <option value="all">{t("ALL_PRODUCTS")}</option>
            {rootCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c)}
              </option>
            ))}
            {showInactive && (
              <option value="inactive">{t("INACTIVE")}</option>
            )}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute end-3 top-3.5 size-4 text-muted-foreground"
          />
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:thin] max-lg:hidden">
        <Pill
          active={filter.tab === "all"}
          onClick={() => onChange({ tab: "all" })}
        >
          {t("ALL_PRODUCTS")}
        </Pill>
        {rootCategories.map((c) => (
          <Pill
            key={c.id}
            active={rootId === c.id}
            onClick={() => selectRoot(c.id)}
          >
            {label(c)}
          </Pill>
        ))}
        {showInactive && (
          <Pill
            active={filter.tab === "inactive"}
            onClick={() => onChange({ tab: "inactive" })}
          >
            {t("INACTIVE")}
          </Pill>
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
