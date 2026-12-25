/**
 * @file components/store/filter/filter-product-card.tsx
 * @role بطاقة منتج لصفحة الفلترة مع fallback آمن للصور وتطبيق نظام التسعير والخصومات الموحّد.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { StarIcon } from "lucide-react"
import type { FilterProduct } from "@/lib/actions/store/filter"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCurrency } from "@/lib/context/currency-context"

const FALLBACK_IMAGE_SRC = "/images/product-placeholder.png"

interface FilterProductCardProps {
  locale: string
  product: FilterProduct
}

export function FilterProductCard({ locale, product }: FilterProductCardProps) {
  const t = useTranslations("FilterPage")
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const { toSypPrice, getDiscount } = useCurrency()

  const initialSrc = product.imageUrl?.trim() || FALLBACK_IMAGE_SRC
  const [imgSrc, setImgSrc] = React.useState(initialSrc)

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImgSrc(product.imageUrl?.trim() || FALLBACK_IMAGE_SRC)
  }, [product.imageUrl])

  const productHref = `/${locale}${APP_ROUTES.PRODUCTS ?? "/products"}/${product.slug}`

  const resolvedPrice = toSypPrice({
    price: product.priceInCents,
    pricingCurrency: product.pricingCurrency,
  })
  const resolvedCompareAt = toSypPrice({
    price: product.compareAtPriceInCents,
    pricingCurrency: product.pricingCurrency,
  })
  const discount = getDiscount({
    price: product.priceInCents,
    compareAtPrice: product.compareAtPriceInCents,
    returnType: "percent",
  })

  const hasValidPrice = Number.isFinite(resolvedPrice)
  const hasValidCompareAt = Number.isFinite(resolvedCompareAt)
  const showCompareAt =
    hasValidPrice && hasValidCompareAt && resolvedCompareAt > resolvedPrice
  const showDiscountBadge = showCompareAt && discount !== null && discount > 0

  return (
    <li className="group flex flex-col overflow-hidden rounded-xl border border-border/60 bg-card transition-colors hover:border-border">
      <Link
        href={productHref}
        className="relative aspect-square w-full overflow-hidden bg-muted/25"
      >
        <Image
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 20vw"
          src={imgSrc}
          alt={product.imageAlt}
          onError={() => {
            if (imgSrc !== FALLBACK_IMAGE_SRC) {
              setImgSrc(FALLBACK_IMAGE_SRC)
            }
          }}
          className="object-cover object-center p-2.5 transition-transform duration-200 group-hover:scale-105"
        />
        {!product.inStock ? (
          <span className="absolute top-2 inset-s-2 rounded-md bg-background/90 px-2 py-0.5 text-[10px] font-medium text-muted-foreground ring-1 ring-border/60">
            {t("OUT_OF_STOCK")}
          </span>
        ) : product.isFeatured ? (
          <span className="absolute top-2 inset-s-2 rounded-md bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
            {t("FEATURED")}
          </span>
        ) : null}

        {showDiscountBadge ? (
          <span className="absolute top-2 inset-e-2 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            {isRtl ? `خصم \u2066${discount}%\u2069` : `-${discount}%`}
          </span>
        ) : null}
      </Link>

      <div className="flex flex-1 flex-col justify-between gap-2 p-3">
        <div className="space-y-1">
          <Link
            href={productHref}
            className="line-clamp-2 text-xs font-medium text-foreground transition-colors group-hover:text-primary sm:text-sm"
          >
            {product.name}
          </Link>

          {product.reviewCount > 0 ? (
            <div className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <StarIcon className="size-3 fill-amber-400 text-amber-400" />
              <span>{product.rating.toFixed(1)}</span>
              <span>({product.reviewCount})</span>
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap items-baseline gap-x-1.5 pt-1 tabular-nums">
          <span className="inline-flex items-baseline gap-1 text-xs font-semibold text-foreground sm:text-sm">
            <bdi>{hasValidPrice ? resolvedPrice : "—"}</bdi>
            {hasValidPrice ? (
              <span className="text-[10px] font-medium text-muted-foreground">
                {currencySymbol}
              </span>
            ) : null}
          </span>
          {showCompareAt ? (
            <del className="inline-flex items-baseline gap-0.5 text-[11px] text-muted-foreground">
              <bdi>{resolvedCompareAt}</bdi>
              <span>{currencySymbol}</span>
            </del>
          ) : null}
        </div>
      </div>
    </li>
  )
}