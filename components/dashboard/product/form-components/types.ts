/**
 * @file components/dashboard/product/form-components/types.ts
 * @description Shared form types, constants, and pure formatting/tree helpers for ProductForm.
 */

import type { z } from "zod"
import type { Category } from "@/lib/actions/categories"
import type { createProductSchema } from "@/lib/actions/products/schemas"
import type { PricingCurrency, ProductWithRelations } from "@/lib/actions/products/types"
import slugify from "slugify"

export type FormInputValues = z.input<typeof createProductSchema>
export type FormOutputValues = z.output<typeof createProductSchema>

export type ProductVariantRecord = {
  id: string
  sku?: string | null
  barcode?: string | null
  name?: string | null
  attributes?: Record<string, string> | null
  image_url?: string | null
  pricing_currency?: PricingCurrency | string | null
  price: number | string
  compare_at_price?: number | string | null
  pack_cost?: number | string | null
  units_per_pack?: number | null
  unit_cost?: number | string | null
  stock_quantity?: number | null
  track_inventory?: boolean | null
  low_stock_threshold?: number | null
  expiration_date?: string | null
  is_active?: boolean | null
  sort_order?: number | null
}

export interface CategoryTreeRow {
  category: Category
  depth: number
}

export const DEFAULT_VARIANT: NonNullable<FormInputValues["variants"]>[number] = {
  sku: "",
  barcode: "",
  name: "",
  attributes: {},
  image_url: "",
  pricing_currency: "SYP",
  price: 0,
  compare_at_price: null,
  pack_cost: null,
  units_per_pack: 1,
  stock_quantity: 0,
  track_inventory: false,
  low_stock_threshold: 5,
  expiration_date: "",
  is_active: true,
  sort_order: 1,
}

export const PRESET_ATTRIBUTE_KEYS = [
  "color",
  "size",
  "weight",
  "shape",
  "dimensions",
  "length",
  "width",
  "height",
  "fit",
  "style",
  "pattern",
  "material",
  "fabric",
  "finish",
  "coating",
  "flavor",
  "scent",
  "volume",
  "capacity",
  "pack_size",
  "roast",
  "strength",
  "storage",
  "ram",
  "edition",
  "model",
  "voltage",
  "power",
  "connectivity",
  "compatibility",
  "skin_type",
  "hair_type",
  "spf",
  "shade",
  "gender",
  "age_group",
  "warranty",
  "origin",
]

export function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

export function parseMoneyInputToStored(
  raw: string,
  currency: PricingCurrency,
  emptyValue: number | null
): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return emptyValue
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) return emptyValue
  if (currency === "USD") {
    return Math.round(Number((parsed * 100).toFixed(6)))
  }
  return Math.round(parsed)
}

export function formatStoredMoneyForInput(
  value: string | number | bigint | null | undefined,
  currency: PricingCurrency
): string {
  if (value === null || value === undefined || value === "") return ""
  const numeric =
    typeof value === "bigint" ? Number(value) : Number(String(value).trim())
  if (!Number.isFinite(numeric)) return ""
  if (currency === "USD") {
    return String(Number((numeric / 100).toFixed(2)))
  }
  return String(Math.round(numeric))
}

export function getMoneyInputProps(currency: PricingCurrency): {
  step: "0.01" | "1"
  inputMode: "decimal" | "numeric"
} {
  return currency === "USD"
    ? { step: "0.01", inputMode: "decimal" }
    : { step: "1", inputMode: "numeric" }
}

export function computeUnitCostStored(
  packCost: string | number | bigint | null | undefined,
  unitsPerPack: number | string | bigint | null | undefined
): number | null {
  if (packCost === null || packCost === undefined || packCost === "") {
    return null
  }
  const cost =
    typeof packCost === "bigint" ? Number(packCost) : Number(packCost)
  const units =
    typeof unitsPerPack === "bigint"
      ? Number(unitsPerPack)
      : Number(unitsPerPack ?? 1)
  if (
    !Number.isFinite(cost) ||
    cost < 0 ||
    !Number.isFinite(units) ||
    units <= 0
  ) {
    return null
  }
  return Math.round(cost / units)
}

export function parseIntegerFieldValue(
  raw: string,
  emptyValue: number | null
): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return emptyValue
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? Math.round(parsed) : emptyValue
}

export function normalizeMoneyAmount(
  value: number | string | bigint | null | undefined
): number | null {
  if (value === null || value === undefined) return null
  const parsed =
    typeof value === "bigint" ? Number(value) : Number(String(value).trim())
  if (!Number.isFinite(parsed)) return null
  const rounded = Math.round(parsed)
  return rounded === 0 ? 0 : rounded
}

export function buildInitialVariants(
  product?: ProductWithRelations | null
): NonNullable<FormInputValues["variants"]> {
  const rawVariants = (product?.product_variants ??
    []) as ProductVariantRecord[]

  if (rawVariants.length === 0) return []

  const sortedVariants = [...rawVariants].sort(
    (a, b) =>
      (a.sort_order ?? Number.MAX_SAFE_INTEGER) -
      (b.sort_order ?? Number.MAX_SAFE_INTEGER)
  )

  return sortedVariants.map((v, idx) => ({
    id: v.id,
    sku: v.sku ? String(v.sku).toUpperCase() : "",
    barcode: v.barcode ?? "",
    name: v.name || "",
    attributes: (v.attributes ?? {}) as Record<string, string>,
    image_url: v.image_url ?? "",
    pricing_currency: normalizePricingCurrency(v.pricing_currency),
    price: normalizeMoneyAmount(v.price) ?? 0,
    compare_at_price: normalizeMoneyAmount(v.compare_at_price),
    pack_cost: normalizeMoneyAmount(v.pack_cost),
    units_per_pack: Number(v.units_per_pack ?? 1) || 1,
    stock_quantity: Number(v.stock_quantity ?? 0),
    track_inventory: Boolean(v.track_inventory),
    low_stock_threshold: Number(v.low_stock_threshold ?? 5),
    expiration_date: v.expiration_date ?? "",
    is_active: Boolean(v.is_active),
    sort_order: v.sort_order || idx + 1,
  }))
}

export function flattenCategoryTree(categories: Category[]): CategoryTreeRow[] {
  const categoryIds = new Set(categories.map((category) => category.id))
  const childrenByParent = new Map<string | null, Category[]>()

  for (const category of categories) {
    const parentId =
      category.parent_id &&
      category.parent_id !== category.id &&
      categoryIds.has(category.parent_id)
        ? category.parent_id
        : null
    const siblings = childrenByParent.get(parentId) ?? []
    siblings.push(category)
    childrenByParent.set(parentId, siblings)
  }

  const sortCategories = (items: Category[]) =>
    items.sort(
      (left, right) =>
        (left.sort_order ?? 0) - (right.sort_order ?? 0) ||
        left.name.localeCompare(right.name)
    )
  const rows: CategoryTreeRow[] = []
  const visited = new Set<string>()

  const addBranch = (category: Category, depth: number) => {
    if (visited.has(category.id)) return
    visited.add(category.id)
    rows.push({ category, depth })

    for (const child of sortCategories(
      childrenByParent.get(category.id) ?? []
    )) {
      addBranch(child, depth + 1)
    }
  }

  for (const root of sortCategories(childrenByParent.get(null) ?? [])) {
    addBranch(root, 0)
  }

  for (const category of sortCategories([...categories])) {
    addBranch(category, 0)
  }

  return rows
}

export function generateSlug(name: string): string {
  return slugify(name, {
    lower: true,
    strict: true,
    replacement: "-",
    trim: true,
  })
}