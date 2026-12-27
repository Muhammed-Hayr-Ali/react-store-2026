"use client"

import { useTranslations } from "next-intl"

import type { Product } from "../shared/logic"
import { useProductSummary } from "../shared/use-product-summary"
import { ProductImage } from "./product-image"

interface DesktopProductCardProps {
  product: Product
  inCart: number
  onSelect: (product: Product) => void
}

export function DesktopProductCard({
  product,
  inCart,
  onSelect,
}: DesktopProductCardProps) {
  const t = useTranslations("POS")
  const { money, options, cheapest, price, disabled, lowStock, stockLabel } =
    useProductSummary(product)

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect(product)}
      className="group relative flex min-w-0 flex-col rounded-2xl border border-border/70 bg-card p-2 text-start transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/50 disabled:pointer-events-none disabled:opacity-40"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-white">
        <ProductImage
          src={product.imageUrl}
          sizes="(min-width: 1280px) 16vw, 25vw"
        />
      </span>
      {cheapest.discount !== null && (
        <span className="absolute inset-s-3 top-3 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-white">
          {t("DISCOUNT", { value: cheapest.discount })}
        </span>
      )}
      {inCart > 0 && (
        <span className="absolute inset-e-3 top-3 grid h-6 min-w-6 place-items-center rounded-full bg-foreground px-1.5 text-xs font-medium text-background tabular-nums">
          {inCart}
        </span>
      )}
      <span className="mt-2 line-clamp-2 min-h-10 px-1 text-sm leading-5">
        <bdi>{product.name}</bdi>
      </span>
      <span className="mt-1 flex flex-wrap items-baseline gap-x-2 px-1">
        <bdi className="text-base font-semibold tabular-nums">{price}</bdi>
        {cheapest.compareAt !== null && (
          <del className="text-xs text-muted-foreground tabular-nums">
            <span className="sr-only">{t("OLD_PRICE")}: </span>
            <bdi>{money(cheapest.compareAt)}</bdi>
          </del>
        )}
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-1 px-1 pb-1 text-xs text-muted-foreground">
        <span className={lowStock ? "text-destructive" : undefined}>
          {stockLabel}
        </span>
        {options > 0 && (
          <span className="rounded-full border border-border/70 px-2">
            {t("OPTIONS_COUNT", { count: options })}
          </span>
        )}
      </span>
    </button>
  )
}
