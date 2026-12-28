"use client"

import { usePricing } from "./hooks"
import { lineKey, maxQuantity, type CartLine, type Product } from "./logic"
import { useVariantLabel } from "./use-variant-label"

/** The rows of a variant picker: label, price and what is already ordered. */
export function useVariantOptions(product: Product | null, lines: CartLine[]) {
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()
  if (!product) return []

  return product.product_variants.map((variant) => {
    const quantity =
      lines.find((l) => l.key === lineKey(product.id, variant.id))?.quantity ??
      0
    const limit = maxQuantity(product, variant)
    const price = resolvePrice({
      price: variant.price,
      compareAtPrice: variant.compare_at_price,
      currency: variant.pricing_currency ?? "SYP",
    }).price
    return {
      variant,
      label: variantLabel(product, variant),
      quantity,
      full: limit !== null && quantity >= limit,
      price,
    }
  })
}