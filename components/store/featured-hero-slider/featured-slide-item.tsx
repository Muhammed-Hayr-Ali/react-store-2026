"use client"

/**
 * @file components/store/featured-hero-slider/featured-slide-item.tsx
 * @description بطاقة الشريحة الواحدة داخل سلايدر المنتجات المميزة.
 */

import * as React from "react"
import { ArrowLeftIcon, ArrowRightIcon, ImageIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import { cn } from "@/lib/utils"
import { Link } from "@/i18n/navigation"
import { QuickShopPicker } from "@/components/shared/quick-shop-picker"
import { useCurrency } from "@/lib/context/currency-context"
import { focusRing, revealClass, type FeaturedSlide } from "./slider-utils"
import { CartIcon } from "@/components/shared/icons"
import { StorageImage } from "@/components/shared/storage-image"

interface FeaturedSlideItemProps {
  slide: FeaturedSlide
  index: number
  total: number
  isActive: boolean
  isRtl: boolean
  onPickerOpenChange: (open: boolean) => void
}

export function FeaturedSlideItem({
  slide,
  index,
  total,
  isActive,
  isRtl,
  onPickerOpenChange,
}: FeaturedSlideItemProps) {
  const t = useTranslations("FeaturedHeroSlider")
  const { toSypPrice, getDiscount } = useCurrency()
  const [failedUrl, setFailedUrl] = React.useState<string | null>(null)
  const imageUrl = slide.default_image_url?.trim() || null
  const showImage = imageUrl !== null && failedUrl !== imageUrl

  const currencySymbol = isRtl ? "ل.س" : "SYP"

  const resolvedPrice = toSypPrice({
    price: slide.price,
    pricingCurrency: slide.pricing_currency,
  })
  const resolvedCompareAt = toSypPrice({
    price: slide.compare_at_price,
    pricingCurrency: slide.pricing_currency,
  })

  const discount = getDiscount({
    price: slide.price,
    compareAtPrice: slide.compare_at_price,
    returnType: "percent",
  })

  const hasValidPrice = Number.isFinite(resolvedPrice)
  const hasDiscount =
    discount !== null &&
    Number.isFinite(resolvedCompareAt) &&
    resolvedCompareAt > resolvedPrice

  const stockSources =
    slide.product_variants.length > 0 ? slide.product_variants : [slide]
  const inStock = stockSources.some(
    (item) => !item.track_inventory || item.stock_quantity > 0
  )

  const productHref = `/product/${slide.slug}`
  const ArrowIcon = isRtl ? ArrowLeftIcon : ArrowRightIcon
  const actionClass = cn(
    "pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-primary px-5 text-sm font-medium text-primary-foreground shadow-md shadow-primary/20 transition-colors hover:bg-primary/90 md:h-11 md:px-6",
    focusRing
  )

  return (
    <div
      role="group"
      aria-roledescription={slide.name}
      aria-label={t("slideAriaLabel", { index: index + 1, total })}
      inert={!isActive}
      className="min-w-0 flex-[0_0_100%] ps-3"
    >
      <article className="group/card relative isolate flex h-full flex-col overflow-hidden rounded-2xl bg-linear-to-br from-muted/70 via-background to-primary/30 md:min-h-96 md:flex-row lg:min-h-104">
        <Link
          href={productHref}
          draggable={false}
          tabIndex={isActive ? 0 : -1}
          aria-label={slide.name}
          className={cn(
            "absolute inset-0 z-10 rounded-2xl",
            focusRing,
            "focus-visible:ring-offset-0 focus-visible:ring-inset"
          )}
        />

        <div className="relative aspect-16/10 w-full shrink-0 md:order-2 md:aspect-auto md:w-1/2">
          <div
            aria-hidden="true"
            className="absolute inset-[12%] -z-10 rounded-full bg-primary/15 blur-3xl"
          />

          {showImage ? (
            <StorageImage
              src={imageUrl}
              bucket="public"
              alt={slide.name}
              nativeImg
              loading={index === 0 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : "auto"}
              decoding="async"
              draggable={false}
              onError={() => setFailedUrl(imageUrl)}
              className={cn(
                "absolute inset-0 size-full object-contain object-center p-4 drop-shadow-xl transition-[scale,opacity] duration-700 ease-out group-hover/card:scale-105 motion-reduce:transition-none md:p-8",
                isActive ? "opacity-100" : "opacity-0 motion-safe:scale-95"
              )}
            />
          ) : (
            <div className="flex size-full items-center justify-center text-muted-foreground/40">
              <ImageIcon aria-hidden="true" className="size-12 stroke-[1.25]" />
            </div>
          )}

          {discount !== null && discount > 0 && (
            <span className="absolute inset-e-3 top-3 rounded-full bg-destructive px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
              {isRtl
                ? `خصم \u2066${discount}%\u2069`
                : t("discount", { value: discount })}
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col items-start justify-center gap-2.5 p-5 text-start md:order-1 md:gap-3 md:p-8 lg:gap-4 lg:p-12">
          <h2
            className={cn(
              revealClass(isActive),
              "line-clamp-2 text-xl leading-snug font-semibold text-balance text-foreground delay-75 md:line-clamp-3 md:text-2xl md:leading-snug lg:text-3xl lg:leading-snug"
            )}
          >
            {slide.name}
          </h2>

          {!inStock && (
            <p
              className={cn(
                revealClass(isActive),
                "text-xs font-medium text-destructive delay-150"
              )}
            >
              {t("outOfStock")}
            </p>
          )}

          <div
            className={cn(
              revealClass(isActive),
              "pointer-events-none relative z-20 mt-auto flex w-full flex-wrap items-center justify-between gap-3 delay-200 md:mt-2 md:w-auto md:justify-start md:gap-6"
            )}
          >
            {slide.price != null && (
              <p className="flex flex-wrap items-baseline gap-x-2">
                <span className="inline-flex items-baseline gap-1 text-xl font-bold text-foreground tabular-nums md:text-2xl">
                  <bdi>{hasValidPrice ? resolvedPrice : "—"}</bdi>
                  {hasValidPrice && (
                    <span className="text-xs font-medium text-muted-foreground md:text-sm">
                      {currencySymbol}
                    </span>
                  )}
                </span>
                {hasDiscount && (
                  <del className="inline-flex items-baseline gap-0.5 text-xs text-muted-foreground tabular-nums md:text-sm">
                    <span className="sr-only">{t("oldPrice")}: </span>
                    <bdi>{resolvedCompareAt}</bdi>
                    <span>{currencySymbol}</span>
                  </del>
                )}
              </p>
            )}

            {inStock ? (
              <QuickShopPicker
                productId={slide.id}
                name={slide.name}
                imageUrl={imageUrl}
                price={slide.price}
                compareAtPrice={slide.compare_at_price}
                stockQuantity={slide.stock_quantity}
                trackInventory={slide.track_inventory}
                pricingCurrency={slide.pricing_currency}
                variants={slide.product_variants}
                onOpenChange={onPickerOpenChange}
              >
                <button
                  type="button"
                  tabIndex={isActive ? 0 : -1}
                  className={actionClass}
                >
                  <CartIcon aria-hidden="true" className="size-4 text-white" />
                  {t("shopNow")}
                </button>
              </QuickShopPicker>
            ) : (
              <Link
                href={productHref}
                draggable={false}
                tabIndex={isActive ? 0 : -1}
                className={actionClass}
              >
                {t("viewProduct")}
                <ArrowIcon aria-hidden="true" className="size-4" />
              </Link>
            )}
          </div>
        </div>
      </article>
    </div>
  )
}
