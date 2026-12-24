"use client"

/**
 * @file components/store/product-listing/product-card.tsx
 * @description Product card using shadcn/ui Button and Badge, edge-to-edge image top, and QuickShopPicker for option & quantity selection across devices.
 */

import * as React from "react"
import Image from "next/image"
import { Link, useRouter } from "@/i18n/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { ImageIcon } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCurrency } from "@/lib/context/currency-context"
import { useWishlist } from "@/lib/context/wishlist-context"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { QuickShopPicker } from "@/components/shared/quick-shop-picker"
import { CartIcon, FavoriteIcon } from "@/components/shared/icons"
import type { ExploreProductItem } from "@/lib/actions/store/storefront-products/types"
import { FALLBACK_IMAGE_SRC } from "@/lib/config/app_config"

interface ProductCardProps {
  product: ExploreProductItem
  priority?: boolean
}

const isAuthError = (error?: string): boolean => {
  if (!error) return false
  const code = error.toUpperCase()
  return (
    code.includes("UNAUTHORIZED") ||
    code.includes("UNAUTHENTICATED") ||
    code.includes("AUTH") ||
    code.includes("LOGIN")
  )
}

export function ProductCard({ product, priority = false }: ProductCardProps) {
  const t = useTranslations("LatestProducts")
  const locale = useLocale()
  const format = useFormatter()
  const router = useRouter()
  const { convertUsdToSyp, hasValidRate } = useCurrency()
  const { isInWishlist, toggleWishlist, isWishlistPending } = useWishlist()

  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null
  )

  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const productHref = `/product/${product.slug}`
  const trimmedName = product.name.trim()

  const imageUrl = product.default_image_url?.trim() || null
  const showImage = imageUrl !== null && failedImageUrl !== imageUrl

  const hasVariants = product.product_variants.length > 0
  const stockSources = hasVariants ? product.product_variants : [product]
  const inStock = stockSources.some(
    (item) => !item.track_inventory || item.stock_quantity > 0
  )

  const isUsd = product.pricing_currency === "USD"
  const toDisplaySyp = (
    amount: number | string | null | undefined
  ): number | null => {
    if (amount == null) return null
    const numeric = Number(amount)
    if (!Number.isFinite(numeric)) return null
    if (!isUsd) return Math.round(numeric)
    return hasValidRate ? convertUsdToSyp(numeric) : Math.round(numeric)
  }

  const price = toDisplaySyp(product.price)
  const compareAtPrice = toDisplaySyp(product.compare_at_price)
  const hasDiscount =
    price != null && compareAtPrice != null && compareAtPrice > price
  const discountPercent = hasDiscount
    ? Math.floor(((compareAtPrice - price) / compareAtPrice) * 100)
    : 0

  const wishlisted = isInWishlist(product.id)
  const wishlistBusy = isWishlistPending(product.id)

  const showLoginRequiredToast = () => {
    toast.error(t("LOGIN_REQUIRED_WISHLIST"), {
      action: {
        label: t("SIGN_IN_ACTION"),
        onClick: () => router.push(APP_ROUTES.AUTH.LOGIN),
      },
    })
  }

  const handleWishlistClick = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (wishlistBusy) return

    const result = await toggleWishlist(product.id)
    if (!result.success) {
      if (isAuthError(result.error)) {
        showLoginRequiredToast()
        return
      }

      toast.error(t("WISHLIST_UPDATE_ERROR"))
    }
  }

  const cartButtonAriaLabel = hasVariants
    ? t("SELECT_OPTIONS_ARIA", { name: trimmedName })
    : t("ADD_TO_CART_ARIA", { name: trimmedName })

  const wishlistButtonAriaLabel = wishlisted
    ? t("REMOVE_FROM_WISHLIST_ARIA", { name: trimmedName })
    : t("ADD_TO_WISHLIST_ARIA", { name: trimmedName })

  const cartButtonNode = (
    <Button
      type="button"
      size="icon"
      variant={inStock ? "secondary" : "destructive"}
      disabled={!inStock}
      aria-label={cartButtonAriaLabel}
      className={cn("group-hover:bg-primary/10 active:scale-95")}
    >
      <CartIcon className="size-5 text-foreground transition-colors group-hover:text-primary" />
    </Button>
  )

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-lg bg-card shadow-2xs ring-1 ring-border/50 group-has-[h3_a:focus-visible]:ring-2 group-has-[h3_a:focus-visible]:ring-ring">
      <div className="relative aspect-square overflow-hidden bg-muted/60">
        {showImage ? (
          <Image
            src={imageUrl}
            alt={trimmedName}
            fill
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 25vw, 50vw"
            className={cn(
              "size-full object-cover object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none",
              !inStock && "opacity-40 grayscale"
            )}
            onError={(e) => {
              if (e.currentTarget.src.endsWith(FALLBACK_IMAGE_SRC)) return
              e.currentTarget.src = FALLBACK_IMAGE_SRC
            }}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground/30">
            <ImageIcon aria-hidden="true" className="size-10 stroke-1" />
          </div>
        )}

        {inStock && discountPercent > 0 && (
          <Badge
            variant="destructive"
            className="pointer-events-none absolute inset-e-0 top-2.5 z-20 h-auto gap-0.5 rounded-none border-transparent bg-red-600/90 px-0.5 py-0.5 text-[10px] leading-none font-normal text-white"
          >
            <span>
              {t("DISCOUNT_BADGE", {
                percent: format.number(discountPercent / 100, {
                  style: "percent",
                }),
              })}
            </span>
          </Badge>
        )}

        <Button
          type="button"
          size="icon"
          variant="secondary"
          aria-pressed={wishlisted}
          aria-busy={wishlistBusy}
          aria-label={wishlistButtonAriaLabel}
          disabled={wishlistBusy}
          onClick={handleWishlistClick}
          className={cn("absolute inset-s-2.5 top-2.5 z-20")}
        >
          <FavoriteIcon
            aria-hidden="true"
            isActive={wishlisted}
            className={cn(
              "size-4.5",
              wishlisted ? "text-destructive" : "text-foreground"
            )}
          />
        </Button>
      </div>

      <div className="flex flex-1 flex-col rounded-b-lg px-2.5 pt-1.5 pb-2.5">
        {!inStock && (
          <p className="mb-1 truncate text-[11px] leading-4 text-muted-foreground sm:text-xs">
            {t("OUT_OF_STOCK_BADGE")}
          </p>
        )}

        <h3
          dir="auto"
          className={cn(
            "mt-1 line-clamp-2 text-xs leading-4 sm:text-sm",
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

        <div className="mt-auto flex items-center justify-between gap-2 pt-1">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {price == null ? (
              <span className="text-[11px] text-muted-foreground sm:text-xs">
                {t("PRICE_UNAVAILABLE")}
              </span>
            ) : (
              <>
                <span className="inline-flex items-baseline gap-0.5 text-xs font-semibold text-foreground tabular-nums sm:text-[13px]">
                  <span className="sr-only">{t("CURRENT_PRICE_LABEL")} </span>
                  <bdi>
                    {format.number(price, { maximumFractionDigits: 0 })}
                  </bdi>
                  <bdi className="text-[10px] font-normal text-muted-foreground sm:text-[11px]">
                    {currencySymbol}
                  </bdi>
                </span>
                {hasDiscount && (
                  <del className="inline-flex items-baseline gap-0.5 text-[11px] text-muted-foreground tabular-nums sm:text-xs">
                    <span className="sr-only">{t("OLD_PRICE_LABEL")} </span>
                    <bdi>
                      {format.number(compareAtPrice, {
                        maximumFractionDigits: 0,
                      })}
                    </bdi>
                    <bdi className="text-[9px] sm:text-[10px]">
                      {currencySymbol}
                    </bdi>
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
                price={product.price}
                compareAtPrice={product.compare_at_price}
                stockQuantity={product.stock_quantity}
                trackInventory={product.track_inventory}
                pricingCurrency={product.pricing_currency}
                variants={product.product_variants}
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
