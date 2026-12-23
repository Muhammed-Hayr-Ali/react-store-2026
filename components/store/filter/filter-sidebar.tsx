/**
 * @file components/store/filter/filter-sidebar.tsx
 * @role الشريط الجانبي لصفحة الفلترة: شجرة تصنيفات قابلة للطي بزر (+) والعلامات التجارية المفعّلة.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import { useTranslations } from "next-intl"
import { MinusIcon, PlusIcon } from "lucide-react"
import {
  type AppliedFilters,
  type FilterFacets,
  type FilterFacetCategory,
} from "@/lib/actions/store/filter"
import { buildFilterQueryString } from "@/lib/actions/store/filter/params"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface FilterSidebarProps {
  locale: string
  facets: FilterFacets
  applied: AppliedFilters
  onSelect?: () => void
}

interface CategoryNode extends FilterFacetCategory {
  children: CategoryNode[]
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

function buildCategoryTree(categories: FilterFacetCategory[]): CategoryNode[] {
  const map = new Map<string, CategoryNode>()
  const roots: CategoryNode[] = []

  for (const cat of categories) {
    map.set(cat.id, { ...cat, children: [] })
  }

  for (const cat of categories) {
    const node = map.get(cat.id)!
    if (cat.parent_id && map.has(cat.parent_id)) {
      map.get(cat.parent_id)!.children.push(node)
    } else {
      roots.push(node)
    }
  }

  const sortNodes = (nodes: CategoryNode[]) => {
    nodes.sort(
      (a, b) =>
        (a.sort_order ?? 0) - (b.sort_order ?? 0) ||
        a.name.localeCompare(b.name)
    )
    for (const node of nodes) {
      if (node.children.length > 0) sortNodes(node.children)
    }
  }

  sortNodes(roots)
  return roots
}

function collectActiveAncestorIds(
  nodes: CategoryNode[],
  targetSlug: string,
  ancestors: string[] = []
): string[] {
  for (const node of nodes) {
    const nextAncestors = [...ancestors, node.id]
    if (node.slug === targetSlug) {
      return ancestors
    }
    if (node.children.length > 0) {
      const found = collectActiveAncestorIds(
        node.children,
        targetSlug,
        nextAncestors
      )
      if (found.length > 0) return found
    }
  }
  return []
}

export function FilterSidebar({
  locale,
  facets,
  applied,
  onSelect,
}: FilterSidebarProps) {
  const t = useTranslations("FilterPage")
  const basePath = `/${locale}${APP_ROUTES.FILTER ?? "/filter"}`

  const categoryTree = React.useMemo(
    () => buildCategoryTree(facets.categories),
    [facets.categories]
  )

  const activeAncestorSet = React.useMemo(() => {
    if (!applied.categorySlug) return new Set<string>()
    return new Set(collectActiveAncestorIds(categoryTree, applied.categorySlug))
  }, [categoryTree, applied.categorySlug])

  const [expandedOverrides, setExpandedOverrides] = React.useState<
    Record<string, boolean>
  >({})

  const toggleExpand = (id: string, currentExpanded: boolean) => {
    setExpandedOverrides((prev) => ({ ...prev, [id]: !currentExpanded }))
  }

  const buildHref = (overrides: Parameters<typeof buildFilterQueryString>[1]) =>
    `${basePath}${buildFilterQueryString(applied, { ...overrides, page: 1 })}`

  const renderCategoryNode = (node: CategoryNode, depth = 0) => {
    const hasChildren = node.children.length > 0
    const isExpanded =
      expandedOverrides[node.id] ?? activeAncestorSet.has(node.id)
    const isActive = applied.categorySlug === node.slug
    const label = getLocalizedLabel(node.name, node.name_ar, locale)

    return (
      <li key={node.id}>
        <div
          style={{ paddingInlineStart: `${depth * 14}px` }}
          className={`flex items-center gap-1 rounded-md py-0.5 pe-1 transition-colors ${
            isActive
              ? "bg-primary/10 text-primary"
              : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
          }`}
        >
          {hasChildren ? (
            <button
              type="button"
              onClick={() => toggleExpand(node.id, isExpanded)}
              aria-expanded={isExpanded}
              aria-label={isExpanded ? `Collapse ${label}` : `Expand ${label}`}
              className="flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {isExpanded ? (
                <MinusIcon className="size-3.5" />
              ) : (
                <PlusIcon className="size-3.5" />
              )}
            </button>
          ) : (
            <span className="inline-block size-6 shrink-0" aria-hidden="true" />
          )}

          <Link
            href={buildHref({
              categorySlug: isActive ? undefined : node.slug,
            })}
            onClick={onSelect}
            aria-current={isActive ? "page" : undefined}
            className={`min-w-0 flex-1 truncate py-1 text-xs sm:text-sm ${
              isActive ? "font-medium text-primary" : ""
            }`}
          >
            {label}
          </Link>
        </div>

        {hasChildren && isExpanded ? (
          <ul className="ms-3.5 mt-0.5 space-y-0.5 border-s border-border/50">
            {node.children.map((child) => renderCategoryNode(child, depth + 1))}
          </ul>
        ) : null}
      </li>
    )
  }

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
          {categoryTree.map((node) => renderCategoryNode(node, 0))}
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