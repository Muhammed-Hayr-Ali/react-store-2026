/**
 * @file components/store/filter/filter-product-card.tsx
 * @role بطاقة منتج لصفحة الفلترة مع fallback آمن للصور ودعم SYP/USD.
 */
"use client"

import * as React from "react"
import Link from "next/link"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { StarIcon } from "lucide-react"
import type { FilterProduct } from "@/lib/actions/store/filter"
import { APP_ROUTES } from "@/lib/config/app-routes"

const FALLBACK_IMAGE_SRC = "/images/product-placeholder.png"

interface FilterProductCardProps {
  locale: string
  product: FilterProduct
}

function formatPrice(amount: number, currency: "SYP" | "USD", locale: string) {
  const formatted = new Intl.NumberFormat(
    locale.startsWith("ar") ? "ar-SY" : "en-US",
    {
      maximumFractionDigits: currency === "USD" ? 2 : 0,
    }
  ).format(amount)

  return currency === "USD" ? `$${formatted}` : `${formatted} ل.س`
}

export function FilterProductCard({ locale, product }: FilterProductCardProps) {
  const t = useTranslations("FilterPage")
  const initialSrc = product.imageUrl?.trim() || FALLBACK_IMAGE_SRC
  const [imgSrc, setImgSrc] = React.useState(initialSrc)

  React.useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setImgSrc(product.imageUrl?.trim() || FALLBACK_IMAGE_SRC)
  }, [product.imageUrl])

  const productHref = `/${locale}${APP_ROUTES.PRODUCTS ?? "/products"}/${product.slug}`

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
          className="object-cover object-center  p-2.5 transition-transform duration-200 group-hover:scale-105"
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

        <div className="flex items-baseline gap-1.5 pt-1">
          <span className="text-xs font-semibold text-foreground sm:text-sm">
            {formatPrice(product.priceInCents, product.pricingCurrency, locale)}
          </span>
          {product.compareAtPriceInCents ? (
            <span className="text-[11px] text-muted-foreground line-through">
              {formatPrice(
                product.compareAtPriceInCents,
                product.pricingCurrency,
                locale
              )}
            </span>
          ) : null}
        </div>
      </div>
    </li>
  )
}