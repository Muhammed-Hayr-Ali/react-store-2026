/** Pure cart logic. Only ids and quantities are stored; prices come from the catalog. */
import type { CartEntry, CartLine, Product, Variant } from "./types"
import type { ResolvePrice } from "./use-pricing"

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
