"use client"

/**
 * @file components/store/category-catalog/product-card.tsx
 * @description Product card for category catalog matching the unified latest-products design,
 * with unified currency/discount pricing, WishlistButton, and QuickShopPicker.
 */

import * as React from "react"
import { StarIcon, ImageIcon } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { cn } from "@/lib/utils"
import { useCurrency } from "@/lib/context/currency-context"
import { Button } from "@/components/ui/button"
import { CartIcon } from "@/components/shared/icons"
import { QuickShopPicker } from "@/components/shared/quick-shop-picker"
import type { CategoryProduct } from "./types"
import { WishlistButton } from "./wishlist-button"
import { StorageImage } from "@/components/shared/storage-image"

interface ProductCardProps {
  product: CategoryProduct
  noImageText: string
}

export function ProductCard({ product, noImageText }: ProductCardProps) {
  const t = useTranslations("LatestProducts")
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const { toSypPrice, getDiscount } = useCurrency()

  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null
  )

  const { priceInCents, compareAtPriceInCents, pricingCurrency } = product
  const trimmedName = product.name.trim()
  const productHref = `/product/${product.slug}`

  const imageUrl = product.imageUrl?.trim() || null
  const showImage = imageUrl !== null && failedImageUrl !== imageUrl

  const stockQuantity = product.stockQuantity ?? 1
  const trackInventory = product.trackInventory ?? false
  const inStock = !trackInventory || stockQuantity > 0

  const currency = pricingCurrency ?? "SYP"

  const resolvedPrice = toSypPrice({
    price: priceInCents,
    pricingCurrency: currency,
  })
  const resolvedCompareAt = toSypPrice({
    price: compareAtPriceInCents,
    pricingCurrency: currency,
  })
  const discount = getDiscount({
    price: priceInCents,
    compareAtPrice: compareAtPriceInCents,
    returnType: "percent",
  })

  const hasValidPrice = Number.isFinite(resolvedPrice)
  const hasDiscount =
    discount !== null &&
    discount > 0 &&
    Number.isFinite(resolvedCompareAt) &&
    resolvedCompareAt > resolvedPrice

  const cartButtonNode = (
    <Button
      type="button"
      size="icon"
      variant={inStock ? "secondary" : "destructive"}
      disabled={!inStock}
      aria-label={t("ADD_TO_CART_ARIA", { name: trimmedName })}
      className={cn("group-hover:bg-primary/10 active:scale-95")}
    >
      <CartIcon className="size-5 text-foreground transition-colors group-hover:text-primary" />
    </Button>
  )

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg bg-card shadow-2xs ring-1 ring-border/50 group-has-[h3_a:focus-visible]:ring-2 group-has-[h3_a:focus-visible]:ring-ring">
      <div className="relative aspect-square overflow-hidden bg-muted/60">
        {showImage ? (
          <StorageImage
            src={imageUrl}
            bucket="public"
            alt={product.imageAlt || trimmedName}
            width={100}
            height={100}
            loading="lazy"
            onError={() => setFailedImageUrl(imageUrl)}

            className={cn(
              "size-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none",
              !inStock && "opacity-40 grayscale"
            )}
          />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-1 text-muted-foreground/40">
            <ImageIcon aria-hidden="true" className="size-10 stroke-1" />
            <span className="text-xs text-muted-foreground">{noImageText}</span>
          </div>
        )}
        {hasDiscount && (
          <span className="absolute inset-e-2.5 top-2.5 z-20 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            {isRtl ? `خصم \u2066${discount}%\u2069` : `-${discount}%`}
          </span>
        )}

        {/* z-20 لتبقى زر المفضلة فوق رابط البطاقة */}
        <div className="absolute inset-s-2.5 top-2.5 z-20">
          <WishlistButton productId={product.id} />
        </div>
      </div>

      <div className="flex flex-1 flex-col rounded-b-lg px-2.5 pt-1.5 pb-2.5">
        {!inStock && (
          <p className="mb-1 truncate text-[11px] leading-4 text-muted-foreground sm:text-xs">
            {t("OUT_OF_STOCK_BADGE")}
          </p>
        )}

        <div className="mt-1 flex items-start justify-between gap-2">
          <h3
            dir="auto"
            className={cn(
              "line-clamp-2 min-w-0 flex-1 text-xs leading-4 sm:text-sm",
              isRtl ? "text-right" : "text-left"
            )}
          >
            <Link
              href={productHref}
              className="outline-none after:absolute after:inset-0 after:z-10"
            >
              <bdi>{trimmedName}</bdi>
            </Link>
          </h3>

          {product.reviewCount > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground tabular-nums">
              <StarIcon className="size-3 fill-amber-500 text-amber-500" />
              {product.rating.toFixed(1)} ({product.reviewCount})
            </span>
          )}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {priceInCents == null ? (
              <span className="text-[11px] text-muted-foreground sm:text-xs">
                {t("PRICE_UNAVAILABLE")}
              </span>
            ) : (
              <>
                <span className="inline-flex items-baseline gap-1 text-xs font-semibold text-foreground tabular-nums sm:text-[13px]">
                  <span className="sr-only">{t("CURRENT_PRICE_LABEL")} </span>
                  <bdi>{hasValidPrice ? resolvedPrice : "—"}</bdi>
                  {hasValidPrice && (
                    <span className="text-[10px] font-medium text-muted-foreground">
                      {currencySymbol}
                    </span>
                  )}
                </span>
                {hasDiscount && (
                  <del className="inline-flex items-baseline gap-0.5 text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                    <span className="sr-only">{t("OLD_PRICE_LABEL")} </span>
                    <bdi>{resolvedCompareAt}</bdi>
                    <span>{currencySymbol}</span>
                  </del>
                )}
              </>
            )}
          </div>

          <div className="relative z-20 shrink-0">
            {inStock ? (
              <QuickShopPicker
                productId={product.id}
                name={trimmedName}
                imageUrl={imageUrl}
                price={priceInCents}
                compareAtPrice={compareAtPriceInCents}
                stockQuantity={stockQuantity}
                trackInventory={trackInventory}
                pricingCurrency={currency}
                variants={
                  product.variantId
                    ? [
                        {
                          id: product.variantId,
                          price: priceInCents,
                          compare_at_price: compareAtPriceInCents,
                          stock_quantity: stockQuantity,
                          track_inventory: trackInventory,
                          image_url: imageUrl,
                          pricing_currency: currency,
                        },
                      ]
                    : []
                }
              >
                {cartButtonNode}
              </QuickShopPicker>
            ) : (
              cartButtonNode
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
