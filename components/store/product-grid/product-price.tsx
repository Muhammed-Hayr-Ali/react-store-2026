/**
 * @file components/store/product-grid/product-price.tsx
 * @type Client Component
 * @description تعرض السعر الحالي والسعر قبل الخصم حسب العملة المختارة.
 */

"use client"

import { useCurrency } from "@/lib/context/currency-context"

interface ProductPriceProps {
  price: number | null
  compareAtPrice: number | null
}

export function ProductPrice({ price, compareAtPrice }: ProductPriceProps) {
  const { formatRawPrice, currentCurrency } = useCurrency()

  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-sm font-semibold text-foreground">
        {price !== null
          ? `${formatRawPrice(price)} ${currentCurrency.symbol}`
          : "—"}
      </span>

      {compareAtPrice !== null && (
        <span className="text-[11px] text-destructive line-through">
          {formatRawPrice(compareAtPrice)} {currentCurrency.symbol}
        </span>
      )}
    </div>
  )
}
