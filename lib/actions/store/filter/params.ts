/**
 * @file lib/actions/store/filter/params.ts
 * @role تحويل معاملات URL (searchParams) إلى مدخلات فلترة آمنة والعكس.
 */
import { FILTER_MAX_PAGE, FILTER_PAGE_SIZE, filterSortSchema } from "./schemas"
import type { FilterSortOption, ProductFilterInput } from "./types"

type SearchParamValue = string | string[] | undefined
export type RawFilterSearchParams = Record<string, SearchParamValue>

function firstString(value: SearchParamValue): string | undefined {
  if (typeof value === "string") return value
  if (Array.isArray(value)) return value[0]
  return undefined
}

function parseBooleanParam(value: SearchParamValue): boolean | undefined {
  const raw = firstString(value)?.trim().toLowerCase()
  if (raw === "1" || raw === "true") return true
  if (raw === "0" || raw === "false") return false
  return undefined
}

function parsePageParam(value: SearchParamValue): number | undefined {
  const raw = Number(firstString(value))
  if (!Number.isInteger(raw) || raw < 1 || raw > FILTER_MAX_PAGE) {
    return undefined
  }
  return raw
}

export function parseFilterSearchParams(
  params: RawFilterSearchParams
): ProductFilterInput {
  const rawSort = firstString(params.sort)
  const sortParsed = filterSortSchema.safeParse(rawSort)
  const sort: FilterSortOption | undefined = sortParsed.success
    ? sortParsed.data
    : undefined

  return {
    q: firstString(params.q)?.trim() || undefined,
    categorySlug: firstString(params.category)?.trim() || undefined,
    brandSlug: firstString(params.brand)?.trim() || undefined,
    inStock: parseBooleanParam(params.inStock),
    featured: parseBooleanParam(params.featured),
    onSale: parseBooleanParam(params.onSale),
    sort,
    page: parsePageParam(params.page),
  }
}

export function buildFilterQueryString(
  input: ProductFilterInput,
  overrides: Partial<ProductFilterInput> = {}
): string {
  const merged: ProductFilterInput = { ...input, ...overrides }
  const search = new URLSearchParams()

  if (merged.q?.trim()) search.set("q", merged.q.trim())
  if (merged.categorySlug?.trim()) search.set("category", merged.categorySlug.trim())
  if (merged.brandSlug?.trim()) search.set("brand", merged.brandSlug.trim())
  if (merged.inStock) search.set("inStock", "1")
  if (merged.featured) search.set("featured", "1")
  if (merged.onSale) search.set("onSale", "1")
  if (merged.sort && merged.sort !== "newest") search.set("sort", merged.sort)

  const page = merged.page ?? 1
  if (page > 1 && page <= FILTER_MAX_PAGE) {
    search.set("page", String(page))
  }

  void FILTER_PAGE_SIZE
  const qs = search.toString()
  return qs ? `?${qs}` : ""
}