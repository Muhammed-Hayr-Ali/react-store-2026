"use client"

/**
- @file components/store/home/latest-products/product-card.tsx
- @description Product card using shadcn/ui Button and Badge, edge-to-edge image top, unified currency/discount pricing, and QuickShopPicker for option & quantity selection across devices.
 */

import * as React from "react"
import { Link, useRouter } from "@/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import { ImageIcon } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useWishlist } from "@/lib/context/wishlist-context"
import { useCurrency } from "@/lib/context/currency-context"
import { Button } from "@/components/ui/button"
import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"
import { QuickShopPicker } from "@/components/shared/quick-shop-picker"
import { CartIcon, FavoriteIcon } from "@/components/shared/icons"
import { StorageImage } from "@/components/shared/storage-image"

interface ProductCardProps {
  product: LatestProductsItem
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

export function ProductCard({ product }: ProductCardProps) {
  const t = useTranslations("LatestProducts")
  const locale = useLocale()
  const router = useRouter()
  const { isInWishlist, toggleWishlist, isWishlistPending } = useWishlist()
  const { toSypPrice, getDiscount } = useCurrency()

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

  const resolvedPrice = toSypPrice({
    price: product.price,
    pricingCurrency: product.pricing_currency,
  })
  const resolvedCompareAt = toSypPrice({
    price: product.compare_at_price,
    pricingCurrency: product.pricing_currency,
  })
  const discount = getDiscount({
    price: product.price,
    compareAtPrice: product.compare_at_price,
    returnType: "percent",
  })

  const hasValidPrice = Number.isFinite(resolvedPrice)
  const hasValidCompareAt = Number.isFinite(resolvedCompareAt)
  const showCompareAt =
    hasValidPrice && hasValidCompareAt && resolvedCompareAt > resolvedPrice
  const showDiscountBadge = showCompareAt && discount !== null && discount > 0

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
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-lg bg-card shadow-2xs ring-1 ring-border/50 group-has-[h3_a:focus-visible]:ring-2 group-has-[h3_a:focus-visible]:ring-ring",
        !inStock && "bg-muted/40 opacity-65 grayscale"
      )}
    >
      {!inStock && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-background/25 p-2"
        >
          <span className="rounded-full bg-foreground/85 px-3 py-1 text-center text-xs font-semibold text-background shadow-sm backdrop-blur-xs sm:text-sm">
            {t("OUT_OF_STOCK_BADGE")}
          </span>
        </div>
      )}

      <div className="relative aspect-square overflow-hidden bg-muted/60">
        {showImage ? (
          <StorageImage
            src={imageUrl}
            bucket="public"
            alt={trimmedName}
            fill
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 25vw, 50vw"
            onError={() => setFailedImageUrl(imageUrl)}
            className={cn(
              "object-contain object-center transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
            )}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground/30">
            <ImageIcon aria-hidden="true" className="size-10 stroke-1" />
          </div>
        )}
        {showDiscountBadge && (
          <span className="absolute inset-e-2.5 top-2.5 z-20 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            {isRtl ? `خصم \u2066${discount}%\u2069` : `-${discount}%`}
          </span>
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
            {product.price == null ? (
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
                {showCompareAt && (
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