/**
 * @file components/store/category-catalog/product-price.tsx
 * @inputs priceInCents, compareAtPriceInCents, pricingCurrency
 * @outputs Rendered JSX.
 */

"use client"

import { useFormatter, useLocale } from "next-intl"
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
  const format = useFormatter()
  const { convertUsdToSyp, hasValidRate } = useCurrency()

  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const isUsd = pricingCurrency === "USD"

  const toDisplaySyp = (amount: number): number => {
    if (!Number.isFinite(amount)) return 0
    if (!isUsd) return Math.round(amount)
    return hasValidRate ? convertUsdToSyp(amount) : Math.round(amount)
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
        {format.number(displayPrice, { maximumFractionDigits: 0 })}{" "}
        {currencySymbol}
      </bdi>
      {hasDiscount && displayCompareAt != null && (
        <del className="text-[11px] text-destructive">
          <bdi>
            {format.number(displayCompareAt, { maximumFractionDigits: 0 })}{" "}
            {currencySymbol}
          </bdi>
        </del>
      )}
    </p>
  )
}