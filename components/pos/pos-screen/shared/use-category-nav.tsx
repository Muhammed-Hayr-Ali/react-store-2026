"use client"

import { useLocale } from "next-intl"

import type { Category, Filter } from "./logic"

export interface CategoryNavOptions {
  categories: Category[]
  filter: Filter
  onClearAll?: () => void
  onChange: (filter: Filter) => void
}

export function useCategoryNav({
  categories,
  filter,
  onClearAll,
  onChange,
}: CategoryNavOptions) {
  const arabic = useLocale().startsWith("ar")
  const label = (c: Category) => (arabic ? c.nameAr : c.nameEn)

  const rootId = filter.tab === "category" ? filter.rootId : null
  const children = categories.filter(
    (c) => rootId !== null && c.parentId === rootId
  )
  const selectRoot = (id: string) =>
    onChange({ tab: "category", rootId: id, childId: null })

  const selectAll = () => {
    onClearAll?.()
    onChange({ tab: "all" })
  }

  return { label, rootId, children, selectRoot, selectAll }
}
