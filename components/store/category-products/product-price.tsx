/**
 * @file components/store/category-products/product-price.tsx
 * @role يعرض السعر بالليرة السورية مع تحويل شرطي من الدولار داخل المكوّن.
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
    if (!Number.isFinite(amount) || amount <= 0) return 0
    if (!isUsd) return Math.round(amount)
    return hasValidRate ? convertUsdToSyp(amount) : Math.round(amount)
  }

  const formatNumber = (value: number) =>
    new Intl.NumberFormat(isRtl ? "ar-SY" : "en-US", {
      maximumFractionDigits: 0,
    }).format(value)

  const displayPrice = toDisplaySyp(priceInCents)
  const displayCompareAt =
    compareAtPriceInCents !== null ? toDisplaySyp(compareAtPriceInCents) : null

  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
      <span className="text-sm font-semibold text-foreground">
        <bdi>
          {formatNumber(displayPrice)} {currencySymbol}
        </bdi>
      </span>
      {displayCompareAt !== null && (
        <span className="text-[11px] text-destructive line-through">
          <bdi>
            {formatNumber(displayCompareAt)} {currencySymbol}
          </bdi>
        </span>
      )}
    </div>
  )
}