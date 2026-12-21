/**
 * @file components/store/category-products/product-price.tsx
 * @inputs priceInCents, compareAtPriceInCents, pricingCurrency
 * @outputs Rendered JSX.
 */

"use client"

import { useLocale } from "next-intl"
import { useCurrency } from "@/lib/context/currency-context"
import type { PricingCurrency } from "@/lib/actions/products/types"

interface ProductPriceProps {
  priceInCents: number
  compareAtPriceInCents: number | null
  pricingCurrency?: PricingCurrency | null
}

export function ProductPrice({
  priceInCents,
  compareAtPriceInCents,
  pricingCurrency,
}: ProductPriceProps) {
  const locale = useLocale()
  const { convertUsdToSyp, hasValidRate } = useCurrency()

  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const isUsd = pricingCurrency === "USD"

  const toDisplaySyp = (amount: number): number => {
    if (!isUsd) return amount
    return hasValidRate ? convertUsdToSyp(amount) : amount
  }

  const displayPrice =
    priceInCents != null && Number.isFinite(priceInCents)
      ? toDisplaySyp(priceInCents)
      : null
  const displayCompareAt =
    compareAtPriceInCents != null && Number.isFinite(compareAtPriceInCents)
      ? toDisplaySyp(compareAtPriceInCents)
      : null

  const hasDiscount =
    displayPrice != null &&
    displayCompareAt != null &&
    displayCompareAt > displayPrice

  if (displayPrice == null) return null

  return (
    <p className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
      <bdi className="text-sm font-semibold text-foreground">
        {displayPrice} {currencySymbol}
      </bdi>
      {hasDiscount && displayCompareAt != null && (
        <del className="text-[11px] text-destructive">
          <bdi>
            {displayCompareAt} {currencySymbol}
          </bdi>
        </del>
      )}
    </p>
  )
}
