"use client"

import { useTranslations } from "next-intl"

import type { Product } from "../lib/types"
import { useMoney } from "../lib/use-money"
import { usePricing } from "../lib/use-pricing"
import { ProductImage } from "./product-image"

const LOW_STOCK = 5

interface ProductCardProps {
  product: Product
  inCart: number
  onSelect: (product: Product) => void
}

export function ProductCard({ product, inCart, onSelect }: ProductCardProps) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()

  const options = product.variants.length
  const sources = options > 0 ? product.variants : [product]
  // Compare after conversion: variants may be priced in different currencies.
  const prices = sources.map(resolvePrice)
  const cheapest = prices.reduce((a, b) =>
    (b.price ?? Infinity) < (a.price ?? Infinity) ? b : a
  )
  const varies = prices.some((p) => p.price !== cheapest.price)
  const unpriced = prices.every((p) => p.price === null)
  const tracked = sources.some((s) => s.tracked)
  const soldOut = sources.every((s) => s.tracked && s.stock <= 0)
  const stock = sources.reduce((sum, s) => sum + (s.tracked ? s.stock : 0), 0)
  const allTracked = sources.every((s) => s.tracked)

  const stockLabel = soldOut
    ? t("STOCK.OUT")
    : !tracked || !allTracked
      ? t("STOCK.AVAILABLE")
      : stock <= LOW_STOCK
        ? t("STOCK.LOW", { count: stock })
        : t("STOCK.IN", { count: stock })

  const price = money(cheapest.price)

  return (
    <button
      type="button"
      disabled={soldOut || unpriced}
      onClick={() => onSelect(product)}
      className="group relative flex min-w-0 flex-col rounded-2xl border bg-card p-2 text-start transition-colors hover:border-foreground/40 focus-visible:ring-2 focus-visible:ring-ring active:bg-muted disabled:pointer-events-none disabled:opacity-40"
    >
      {/* Product photos usually have a white background. */}
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-white">
        <ProductImage
          src={product.imageUrl}
          sizes="(min-width: 1280px) 16vw, (min-width: 640px) 25vw, 50vw"
        />
      </span>
      {cheapest.discount !== null && (
        <span className="absolute start-3 top-3 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-white">
          {t("DISCOUNT", { value: cheapest.discount })}
        </span>
      )}
      {inCart > 0 && (
        <span className="absolute end-3 top-3 grid h-6 min-w-6 place-items-center rounded-full bg-foreground px-1.5 text-xs font-medium tabular-nums text-background">
          {inCart}
        </span>
      )}
      <span className="mt-2 line-clamp-2 min-h-10 px-1 text-sm leading-5">
        <bdi>{product.name}</bdi>
      </span>
      <span className="mt-1 flex flex-wrap items-baseline gap-x-2 px-1">
        <bdi className="text-base font-semibold tabular-nums">
          {varies ? t("FROM_PRICE", { price }) : price}
        </bdi>
        {cheapest.compareAt !== null && (
          <del className="text-xs tabular-nums text-muted-foreground">
            <span className="sr-only">{t("OLD_PRICE")}: </span>
            <bdi>{money(cheapest.compareAt)}</bdi>
          </del>
        )}
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-1 px-1 pb-1 text-xs text-muted-foreground">
        <span
          className={
            soldOut || (allTracked && stock <= LOW_STOCK)
              ? "text-destructive"
              : undefined
          }
        >
          {stockLabel}
        </span>
        {options > 0 && (
          <span className="rounded-full border px-2">
            {t("OPTIONS_COUNT", { count: options })}
          </span>
        )}
      </span>
    </button>
  )
}
