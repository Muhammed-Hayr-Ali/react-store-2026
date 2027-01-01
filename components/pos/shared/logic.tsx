/** Types and pure POS logic: catalog, cart and the checkout integration point. */
import { submitPosOrder } from "@/lib/actions/pos/mutations/sales"
import type {
  SubmitPosOrderInput,
  SubmitPosOrderResult,
} from "@/lib/actions/pos/sales-types"
import type {
  CategoriesPayload,
  CategoryWithDescendants,
  GetAllProductsResult,
  GetCategoriesResult,
  PosProductsPayload,
  PricingCurrency,
  ProductItem,
  ProductVariant,
  SmallProductItem,
} from "@/lib/actions/pos/types"
import type { ResolvePrice } from "./hooks"

/** The one translation namespace of the POS. Server-safe: no "use client" here. */
export const I18N_NAMESPACE = "POS"

/* ───── Types ───── */

export type Currency = PricingCurrency
export type Variant = ProductVariant
export type Product = ProductItem
export type InactiveProduct = SmallProductItem
export type Category = CategoryWithDescendants

export type {
  CategoriesPayload,
  CategoryWithDescendants,
  GetAllProductsResult,
  GetCategoriesResult,
  PosProductsPayload,
  PricingCurrency,
  ProductItem,
  ProductVariant,
  SmallProductItem,
  SubmitPosOrderInput,
  SubmitPosOrderResult,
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
  /** Effective low-stock threshold for the line's product or variant. */
  lowStockThreshold: number | null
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

const currency = (value: unknown, fallback: PricingCurrency): PricingCurrency =>
  value === "USD" || value === "SYP" ? value : fallback

/** Returns the `data` object, or `null` when the request failed. */
function payload(result: unknown): Row | null {
  if (!isRow(result)) return null
  if (result.success === false || result.ok === false) return null
  if (!isRow(result.data) || !Array.isArray(result.data.items)) return null
  return result.data
}

function toCategory(row: Row): Category {
  const id = text(row.id)
  const ids = Array.isArray(row.categoryIds)
    ? row.categoryIds.filter((v): v is string => typeof v === "string")
    : []
  const descendantIds = Array.isArray(row.descendantIds)
    ? row.descendantIds.filter((v): v is string => typeof v === "string")
    : []
  const name = text(row.name)
  return {
    id,
    name,
    name_ar: text(row.name_ar) || name,
    slug: text(row.slug),
    parent_id: optionalText(row.parent_id),
    categoryIds: ids.length > 0 ? ids : [id],
    descendantIds,
  }
}

function toAttributes(value: unknown): ProductVariant["attributes"] {
  if (isRow(value)) {
    const clean: Record<string, string> = {}
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === "string" && v.length > 0) clean[k] = v
    }
    return clean as ProductVariant["attributes"]
  }
  return {} as ProductVariant["attributes"]
}

function toVariant(
  row: Row,
  parent: Omit<Product, "product_variants">
): Variant | null {
  const id = text(row.id)
  if (!id) return null

  const ownPrice = amount(row.price)
  const parentCurrency = parent.pricing_currency ?? "SYP"
  const resolvedCurrency =
    ownPrice === null
      ? parentCurrency
      : currency(row.pricing_currency, parentCurrency)

  const ownThreshold = amount(row.low_stock_threshold)

  return {
    id,
    name: optionalText(row.name),
    attributes: toAttributes(row.attributes),
    barcode: barcodeText(row.barcode),
    price: ownPrice ?? parent.price,
    compare_at_price: amount(row.compare_at_price),
    pricing_currency: resolvedCurrency,
    image_url: optionalText(row.image_url),
    stock_quantity: amount(row.stock_quantity) ?? 0,
    track_inventory: row.track_inventory === true,
    low_stock_threshold: ownThreshold ?? parent.low_stock_threshold,
  }
}

function toProduct(row: Row): Product | null {
  const id = text(row.id)
  const price = amount(row.price)
  // A product without an id or a valid price must never be sellable.
  if (!id || price === null) return null

  const base: Omit<Product, "product_variants"> = {
    id,
    name: text(row.name),
    barcode: barcodeText(row.barcode),
    category_id: text(row.category_id),
    default_image_url: text(row.default_image_url),
    price,
    compare_at_price: amount(row.compare_at_price),
    pricing_currency: currency(row.pricing_currency, "SYP"),
    stock_quantity: amount(row.stock_quantity) ?? 0,
    track_inventory: row.track_inventory === true,
    low_stock_threshold: amount(row.low_stock_threshold) ?? 0,
  }

  const product_variants = rows(row.product_variants)
    .map((v) => toVariant(v, base))
    .filter((v): v is Variant => v !== null)

  return { ...base, product_variants }
}

function toInactive(row: Row): InactiveProduct {
  return {
    id: text(row.id),
    name: text(row.name),
    barcode: barcodeText(row.barcode),
    default_image_url: text(row.default_image_url),
    price: amount(row.price) ?? 0,
    pricing_currency: currency(row.pricing_currency, "SYP"),
  }
}

export function buildCatalog(
  categoriesResult: GetCategoriesResult | unknown,
  productsResult: GetAllProductsResult | unknown
): Catalog {
  const categoryData = payload(categoriesResult)
  const productData = payload(productsResult)
  const categories = rows(categoryData?.items).map(toCategory)

  const rootCategories = Array.isArray(categoryData?.rootItems)
    ? rows(categoryData.rootItems).map(toCategory)
    : categories.filter((c) => c.parent_id === null)

  return {
    categories,
    rootCategories,
    products: rows(productData?.items)
      .map(toProduct)
      .filter((p): p is Product => p !== null),
    inactive: rows(productData?.inactiveItems).map(toInactive),
    categoriesFailed: categoryData === null,
    productsFailed: productData === null,
  }
}

function variantValues(variant: Variant): string[] {
  const attrs: unknown = variant.attributes
  if (Array.isArray(attrs)) {
    return attrs.filter((v): v is string => typeof v === "string")
  }
  if (isRow(attrs)) {
    return Object.values(attrs).filter((v): v is string => typeof v === "string")
  }
  return []
}

/** Lower-cases, unifies Arabic letter forms and converts Arabic digits. */
export function normalizeText(value: string | null | undefined): string {
  return (value ?? "")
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
    ...product.product_variants.flatMap((v) => [
      v.barcode,
      v.name ?? "",
      ...variantValues(v),
    ]),
  ].some((field) => normalizeText(field).includes(query))
}

/**
 * Comparable form of a barcode: no spaces or invisible marks, and a 12-digit
 * UPC-A equals the same code read as EAN-13 (with a leading zero).
 */
export function barcodeKey(value: string | null | undefined): string {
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
    const variant = product.product_variants.find(
      (v) => barcodeKey(v.barcode) === code
    )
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
  if (!source.track_inventory) return null
  return Math.max(0, source.stock_quantity)
}

export function effectiveLowStockThreshold(
  product: Product,
  variant: Variant | null
): number | null {
  return variant?.low_stock_threshold ?? product.low_stock_threshold ?? null
}

export function isLowStockLine(
  line: Pick<CartLine, "maxQuantity" | "lowStockThreshold">
): boolean {
  return (
    line.maxQuantity !== null &&
    line.lowStockThreshold !== null &&
    line.maxQuantity <= line.lowStockThreshold
  )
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
      product.product_variants.find((v) => v.id === entry.variantId) ?? null
    // Drop lines whose variant disappeared, or that now require a variant.
    if (entry.variantId !== null && !variant) return []
    if (entry.variantId === null && product.product_variants.length > 0) return []
    const source = variant ?? product
    const limit = maxQuantity(product, variant)
    const quantity =
      limit === null ? entry.quantity : Math.min(entry.quantity, limit)
    if (quantity <= 0) return []
    const resolved = resolvePrice({
      price: source.price,
      compareAtPrice: source.compare_at_price,
      currency: source.pricing_currency ?? "SYP",
    })
    return [
      {
        ...entry,
        quantity,
        key: lineKey(entry.productId, entry.variantId),
        product,
        variant,
        unitPrice: resolved.price,
        maxQuantity: limit,
        lowStockThreshold: effectiveLowStockThreshold(product, variant),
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

export async function submitOrder(
  entries: CartEntry[],
  options?: Omit<SubmitPosOrderInput, "items">
): Promise<SubmitPosOrderResult> {
  return submitPosOrder({
    items: entries.map((e) => ({
      productId: e.productId,
      variantId: e.variantId,
      quantity: e.quantity,
    })),
    ...options,
  })
}

/* ───── Filter ───── */

export type Filter =
  | { tab: "all" }
  | { tab: "category"; rootId: string; childId: string | null }
  | { tab: "inactive" }