/** Types and pure POS logic: catalog, cart and the checkout integration point. */
import type { ResolvePrice } from "./hooks"

/** The one translation namespace of the POS. Server-safe: no "use client" here. */
export const I18N_NAMESPACE = "POS"

/* ───── Types ───── */

export type Currency = "SYP" | "USD"

export interface Variant {
  id: string
  name: string | null
  attributes: string[]
  barcode: string
  price: number
  compareAtPrice: number | null
  currency: Currency
  imageUrl: string | null
  stock: number
  tracked: boolean
}

export interface Product {
  id: string
  name: string
  barcode: string
  categoryId: string | null
  imageUrl: string | null
  price: number
  compareAtPrice: number | null
  currency: Currency
  stock: number
  tracked: boolean
  variants: Variant[]
}

export interface InactiveProduct {
  id: string
  name: string
  barcode: string
  imageUrl: string | null
}

export interface Category {
  id: string
  nameEn: string
  nameAr: string
  parentId: string | null
  categoryIds: string[]
}

export interface Catalog {
  categories: Category[]
  rootCategories: Category[]
  products: Product[]
  inactive: InactiveProduct[]
  categoriesFailed: boolean
  productsFailed: boolean
}

export interface CartEntry {
  productId: string
  variantId: string | null
  quantity: number
}

export interface CartLine extends CartEntry {
  key: string
  product: Product
  variant: Variant | null
  /** In SYP; `null` when the price cannot be converted. */
  unitPrice: number | null
  /** `null` when inventory is not tracked (no upper limit). */
  maxQuantity: number | null
}

/* ───── Catalog, search and barcode ───── */

/**
 * Runtime normalisation of the server results, plus search and barcode lookup.
 * Input is read as `unknown`, so the UI does not depend on the exact shape of
 * the action types and a malformed payload cannot crash the screen.
 */

type Row = Record<string, unknown>

const isRow = (value: unknown): value is Row =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const rows = (value: unknown): Row[] =>
  Array.isArray(value) ? value.filter(isRow) : []

const text = (value: unknown): string =>
  typeof value === "string" ? value : ""

const optionalText = (value: unknown): string | null => text(value) || null

// Some databases return barcodes as numbers.
const barcodeText = (value: unknown): string =>
  typeof value === "number" ? String(value) : text(value)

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

function toVariant(
  row: Row,
  parent: Omit<Product, "variants">
): Variant | null {
  const ownPrice = amount(row.price)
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
    barcode: barcodeText(row.barcode),
    price: ownPrice ?? parent.price,
    compareAtPrice: amount(row.compare_at_price),
    // An inherited price keeps the parent's currency.
    currency:
      ownPrice === null
        ? parent.currency
        : currency(row.pricing_currency, parent.currency),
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
    barcode: barcodeText(row.barcode),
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
    barcode: barcodeText(row.barcode),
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

/**
 * Comparable form of a barcode: no spaces or invisible marks, and a 12-digit
 * UPC-A equals the same code read as EAN-13 (with a leading zero).
 */
export function barcodeKey(value: string): string {
  const code = normalizeText(value).replace(
    /[\s\u200b-\u200f\u2066-\u2069]/g,
    ""
  )
  return /^\d{12}$/.test(code) ? `0${code}` : code
}

export function findByBarcode(
  products: Product[],
  scanned: string
): { product: Product; variant: Variant | null } | null {
  const code = barcodeKey(scanned)
  if (!code) return null
  // Variant barcodes are the most specific, so they win.
  for (const product of products) {
    const variant = product.variants.find((v) => barcodeKey(v.barcode) === code)
    if (variant) return { product, variant }
  }
  const product = products.find((p) => barcodeKey(p.barcode) === code)
  return product ? { product, variant: null } : null
}

/* ───── Cart ───── */

/** Pure cart logic. Only ids and quantities are stored; prices come from the catalog. */

export const lineKey = (productId: string, variantId: string | null): string =>
  `${productId}:${variantId ?? ""}`

export function maxQuantity(
  product: Product,
  variant: Variant | null
): number | null {
  const source = variant ?? product
  return source.tracked ? source.stock : null
}

export function resolveLines(
  entries: CartEntry[],
  products: Product[],
  resolvePrice: ResolvePrice
): CartLine[] {
  const byId = new Map(products.map((p) => [p.id, p]))
  return entries.flatMap((entry) => {
    const product = byId.get(entry.productId)
    if (!product) return []
    const variant =
      product.variants.find((v) => v.id === entry.variantId) ?? null
    // Drop lines whose variant disappeared, or that now require a variant.
    if (entry.variantId !== null && !variant) return []
    if (entry.variantId === null && product.variants.length > 0) return []
    const source = variant ?? product
    const limit = maxQuantity(product, variant)
    const quantity =
      limit === null ? entry.quantity : Math.min(entry.quantity, limit)
    if (quantity <= 0) return []
    return [
      {
        ...entry,
        quantity,
        key: lineKey(entry.productId, entry.variantId),
        product,
        variant,
        unitPrice: resolvePrice(source).price,
        maxQuantity: limit,
      },
    ]
  })
}

export function lineTotal(line: CartLine): number | null {
  return line.unitPrice === null
    ? null
    : (Math.round(line.unitPrice * 100) * line.quantity) / 100
}

/** `null` if any line has no price, so a partial total is never shown. */
export function orderTotal(lines: CartLine[]): number | null {
  let minor = 0
  for (const line of lines) {
    const total = lineTotal(line)
    if (total === null) return null
    minor += Math.round(total * 100)
  }
  return minor / 100
}

/* ───── Checkout ───── */

/**
 * Checkout integration point. No order action exists yet, so this reports
 * failure and the cart is kept. Replace the body with your server action; it
 * must re-read prices and stock on the server and never trust client totals.
 */

export async function submitOrder(
  entries: CartEntry[]
): Promise<{ success: boolean }> {
  void entries
  return { success: false }
}

/* ───── Filter ───── */

export type Filter =
  | { tab: "all" }
  | { tab: "category"; rootId: string; childId: string | null }
  | { tab: "inactive" }
