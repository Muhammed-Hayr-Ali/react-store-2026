"use client"

import { useTranslations } from "next-intl"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { Product } from "../shared/logic"
import { useProductSummary } from "../shared/use-product-summary"
import { ProductImage } from "./product-image"
import { useLongPress } from "../shared/use-long-press"

interface MobileProductCardProps {
  product: Product
  inCart: number
  onSelect: (product: Product) => void
  onLongPress: (product: Product) => void
}

export function MobileProductCard({
  product,
  inCart,
  onSelect,
  onLongPress,
}: MobileProductCardProps) {
  const t = useTranslations("POS")
  const { money, options, cheapest, price, disabled, lowStock, stockLabel } =
    useProductSummary(product)
  const press = useLongPress(
    () => onLongPress(product),
    () => {
      if (!disabled) onSelect(product)
    }
  )

  return (
    <Button
      type="button"
      variant="outline"
      // لا نستخدم disabled حتى يعمل الضغط المطول على المنتج النافد
      aria-disabled={disabled}
      {...press}
      className="group relative h-auto w-full min-w-0 flex-col items-stretch justify-start gap-0 rounded-2xl bg-card p-2 text-start font-normal whitespace-normal hover:border-foreground/30 select-none [-webkit-touch-callout:none] aria-disabled:opacity-40"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-white">
        <ProductImage
          src={product.default_image_url}
          sizes="(min-width: 640px) 25vw, 50vw"
        />
      </span>
      {cheapest.discount !== null && (
        <Badge className="absolute inset-s-3 top-3 bg-destructive font-semibold text-white">
          {t("DISCOUNT", { value: cheapest.discount })}
        </Badge>
      )}
      {inCart > 0 && (
        <Badge className="absolute inset-e-3 top-3 h-6 min-w-6 tabular-nums">
          {inCart}
        </Badge>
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
          <Badge variant="outline" className="font-normal">
            {t("OPTIONS_COUNT", { count: options })}
          </Badge>
        )}
      </span>
    </Button>
  )
}
