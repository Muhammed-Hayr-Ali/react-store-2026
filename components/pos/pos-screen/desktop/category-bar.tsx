"use client"

import { useTranslations } from "next-intl"

import type { Category } from "../shared/logic"
import {
  useCategoryNav,
  type CategoryNavOptions,
} from "../shared/use-category-nav"
import { Pill } from "./pill"

interface DesktopCategoryBarProps extends CategoryNavOptions {
  rootCategories: Category[]
  showInactive: boolean
  hasSearch: boolean
}

const ROW =
  "flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"

export function DesktopCategoryBar({
  rootCategories,
  showInactive,
  hasSearch,
  ...options
}: DesktopCategoryBarProps) {
  const t = useTranslations("POS")
  const { filter, onChange } = options
  const { label, rootId, children, selectRoot, selectAll } =
    useCategoryNav(options)

  return (
    <nav aria-label={t("CATEGORIES")} className="space-y-2">
      <div className="flex scrollbar-thin gap-2 overflow-x-auto pb-1">
        <Pill active={filter.tab === "all" && !hasSearch} onClick={selectAll}>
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
