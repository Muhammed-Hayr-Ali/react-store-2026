"use client"

/**
 * The only place prices are converted. Follows the store's own logic in
 * `useCurrency`: every price is shown and summed in SYP.
 */
import { useCurrency } from "@/lib/context/currency-context"

import type { Currency } from "./types"

export interface Priced {
  price: number
  compareAtPrice: number | null
  currency: Currency
}

export interface ResolvedPrice {
  /** SYP amount, or `null` when it cannot be converted (e.g. no rate). */
  price: number | null
  compareAt: number | null
  discount: number | null
}

export type ResolvePrice = (source: Priced) => ResolvedPrice

export function usePricing(): ResolvePrice {
  const { toSypPrice, getDiscount } = useCurrency()

  return (source) => {
    const price = toSypPrice({
      price: source.price,
      pricingCurrency: source.currency,
    })
    const compareAt = toSypPrice({
      price: source.compareAtPrice,
      pricingCurrency: source.currency,
    })
    const discount = getDiscount({
      price: source.price,
      compareAtPrice: source.compareAtPrice,
      returnType: "percent",
    })
    const valid = Number.isFinite(price)
    const hasDiscount =
      valid &&
      discount !== null &&
      discount > 0 &&
      Number.isFinite(compareAt) &&
      compareAt > price

    return {
      price: valid ? price : null,
      compareAt: hasDiscount ? compareAt : null,
      discount: hasDiscount ? discount : null,
    }
  }
}
