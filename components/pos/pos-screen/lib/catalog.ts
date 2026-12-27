/**
 * Runtime normalisation of the server results, plus search and barcode lookup.
 * Input is read as `unknown`, so the UI does not depend on the exact shape of
 * the action types and a malformed payload cannot crash the screen.
 */
import type {
  Catalog,
  Category,
  Currency,
  InactiveProduct,
  Product,
  Variant,
} from "./types"

type Row = Record<string, unknown>

const isRow = (value: unknown): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter(isRow) : []

const text = (value: unknown): string => (typeof value === "string" ? value : "")

const optionalText = (value: unknown): string | null => text(value) || null

const amount = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null

const currency = (value: unknown, fallback: Currency): Currency =>
  value === "USD" || value === "SYP" ? value : fallback

/** Returns the `data` object, or `null` when the request failed. */
function payload(result: unknown): Row | null {
  if (!isRow(result) || result.success === false || result.ok === false) {
    return null
  }
  return isRow(result.data) && Array.isArray(result.data.items)
    ? result.data
    : null
}

function toCategory(row: Row): Category {
  const id = text(row.id)
  const ids = Array.isArray(row.categoryIds)
    ? row.categoryIds.filter((v): v is string => typeof v === "string")
    : []
  return {
    id,
    nameEn: text(row.name),
    nameAr: text(row.name_ar) || text(row.name),
    parentId: optionalText(row.parent_id),
    categoryIds: ids.length > 0 ? ids : [id],
  }
}

function toVariant(row: Row, parent: Omit<Product, "variants">): Variant | null {
  const price = amount(row.price) ?? parent.price
  const id = text(row.id)
  if (!id) return null
  return {
    id,
    name: optionalText(row.name),
    attributes: isRow(row.attributes)
      ? Object.values(row.attributes).filter(
          (v): v is string => typeof v === "string" && v.length > 0
        )
      : [],
    barcode: text(row.barcode),
    price,
    compareAtPrice: amount(row.compare_at_price),
    currency: currency(row.pricing_currency, parent.currency),
    imageUrl: optionalText(row.image_url),
    stock: amount(row.stock_quantity) ?? 0,
    tracked: row.track_inventory === true,
  }
}

function toProduct(row: Row): Product | null {
  const id = text(row.id)
  const price = amount(row.price)
  // A product without an id or a valid price must never be sellable.
  if (!id || price === null) return null
  const base: Omit<Product, "variants"> = {
    id,
    name: text(row.name),
    barcode: text(row.barcode),
    categoryId: optionalText(row.category_id),
    imageUrl: optionalText(row.default_image_url),
    price,
    compareAtPrice: amount(row.compare_at_price),
    currency: currency(row.pricing_currency, "SYP"),
    stock: amount(row.stock_quantity) ?? 0,
    tracked: row.track_inventory === true,
  }
  const variants = rows(row.product_variants)
    .map((v) => toVariant(v, base))
    .filter((v): v is Variant => v !== null)
  return { ...base, variants }
}

function toInactive(row: Row): InactiveProduct {
  return {
    id: text(row.id),
    name: text(row.name),
    barcode: text(row.barcode),
    imageUrl: optionalText(row.default_image_url),
  }
}

export function buildCatalog(
  categoriesResult: unknown,
  productsResult: unknown
): Catalog {
  const categoryData = payload(categoriesResult)
  const productData = payload(productsResult)
  const categories = rows(categoryData?.items).map(toCategory)

  return {
    categories,
    rootCategories: categories.filter((c) => c.parentId === null),
    products: rows(productData?.items)
      .map(toProduct)
      .filter((p): p is Product => p !== null),
    inactive: rows(productData?.inactiveItems).map(toInactive),
    categoriesFailed: categoryData === null,
    productsFailed: productData === null,
  }
}

/** Lower-cases, unifies Arabic letter forms and converts Arabic digits. */
export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .trim()
}

export function matchesProduct(product: Product, query: string): boolean {
  if (!query) return true
  return [
    product.name,
    product.barcode,
    ...product.variants.flatMap((v) => [
      v.barcode,
      v.name ?? "",
      ...v.attributes,
    ]),
  ].some((field) => normalizeText(field).includes(query))
}

export function findByBarcode(
  products: Product[],
  code: string
): { product: Product; variant: Variant | null } | null {
  // Variant barcodes are the most specific, so they win.
  for (const product of products) {
    const variant = product.variants.find(
      (v) => normalizeText(v.barcode) === code
    )
    if (variant) return { product, variant }
  }
  const product = products.find((p) => normalizeText(p.barcode) === code)
  return product ? { product, variant: null } : null
}
