/**
 * @file components/store/category-slug-products/product-price.tsx
 * @type Client Component
 * @description يعرض السعر بالعملة المختارة عبر CurrencyProvider.
 */

"use client"

import { useCurrency } from "@/lib/context/currency-context"

interface ProductPriceProps {
  priceInCents: number
  compareAtPriceInCents: number | null
}

export function ProductPrice({
  priceInCents,
  compareAtPriceInCents,
}: ProductPriceProps) {
  // formatPrice تستقبل السنتات وتعيد السعر مع رمز العملة
  const { formatPrice } = useCurrency()

  return (
    <div className="flex flex-wrap items-baseline gap-x-1.5">
      <span className="text-sm font-semibold text-foreground">
        {formatPrice(priceInCents)}
      </span>
      {compareAtPriceInCents !== null && (
        <span className="text-[11px] text-destructive line-through">
          {formatPrice(compareAtPriceInCents)}
        </span>
      )}
    </div>
  )
}
