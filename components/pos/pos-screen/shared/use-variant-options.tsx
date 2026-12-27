"use client"

import { usePricing } from "./hooks"
import { lineKey, maxQuantity, type CartLine, type Product } from "./logic"
import { useVariantLabel } from "./use-variant-label"

/** The rows of a variant picker: label, price and what is already ordered. */
export function useVariantOptions(product: Product | null, lines: CartLine[]) {
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()
  if (!product) return []

  return product.variants.map((variant) => {
    const quantity =
      lines.find((l) => l.key === lineKey(product.id, variant.id))?.quantity ??
      0
    const limit = maxQuantity(product, variant)
    return {
      variant,
      label: variantLabel(product, variant),
      quantity,
      full: limit !== null && quantity >= limit,
      price: resolvePrice(variant).price,
    }
  })
}
