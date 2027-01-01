"use client"

import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select"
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
        <NativeSelect
          aria-label={t("CATEGORIES")}
          value={rootId ?? "all"}
          onChange={(event) => {
            const value = event.target.value
            if (value === "all") {
              onChange({ tab: value })
            } else selectRoot(value)
          }}
          className="min-w-0 flex-1 [&>select]:h-11"
        >
          <NativeSelectOption value="all">
            {t("ALL_PRODUCTS")}
          </NativeSelectOption>
          {rootCategories.map((c) => (
            <NativeSelectOption key={c.id} value={c.id}>
              {label(c)}
            </NativeSelectOption>
          ))}
        </NativeSelect>
        {(hasSearch || filter.tab !== "all") && (
          <Button
            type="button"
            variant="outline"
            onClick={selectAll}
            className="h-11 shrink-0 rounded-full px-4 text-xs"
          >
            {t("ALL_PRODUCTS")}
          </Button>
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
