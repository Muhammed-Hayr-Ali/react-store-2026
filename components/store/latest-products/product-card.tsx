"use client"

/**
 * @file components/store/home/latest-products/product-card.tsx
 * @description Product card with default image, stock/discount label, wishlist toggle, cart/quick-shop action, and currency-converted price.
 */

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { HeartIcon, ImageIcon, Loader2Icon, PlusIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useCurrency } from "@/lib/context/currency-context"
import { useCart } from "@/lib/context/cart-context"
import { useWishlist } from "@/lib/context/wishlist-context"
import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"
import { QuickShopPicker } from "./quick-shop-picker"

interface ProductCardProps {
  product: LatestProductsItem
}

export function ProductCard({ product }: ProductCardProps) {
  const t = useTranslations("LatestProducts")
  const locale = useLocale()
  const format = useFormatter()
  const { formatPrice } = useCurrency()
  const { addItem, isPending: isCartPending } = useCart()
  const { isInWishlist, toggleWishlist, isWishlistPending } = useWishlist()

  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null
  )

  const isRtl = locale.startsWith("ar")
  const productHref = `/product/${product.slug}`

  const imageUrl = product.default_image_url?.trim() || null
  const showImage = imageUrl !== null && failedImageUrl !== imageUrl

  const hasVariants = product.product_variants.length > 0
  const stockSources = hasVariants ? product.product_variants : [product]
  const inStock = stockSources.some(
    (item) => !item.track_inventory || item.stock_quantity > 0
  )

  const { price, compare_at_price: compareAtPrice } = product
  const hasDiscount =
    price != null && compareAtPrice != null && compareAtPrice > price
  const discountPercent = hasDiscount
    ? Math.floor(((compareAtPrice - price) / compareAtPrice) * 100)
    : 0

  const wishlisted = isInWishlist(product.id)
  const wishlistBusy = isWishlistPending(product.id)

  const handleWishlistClick = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (wishlistBusy) return
    await toggleWishlist(product.id)
  }

  const handleDirectAddToCart = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (!inStock || isCartPending) return
    await addItem({
      product_id: product.id,
      quantity: 1,
    })
  }

  const cartButtonAriaLabel = hasVariants
    ? isRtl
      ? `اختيار خيارات ${product.name}`
      : `Select options for ${product.name}`
    : isRtl
      ? `إضافة ${product.name} إلى السلة`
      : `Add ${product.name} to cart`

  const wishlistButtonAriaLabel = wishlisted
    ? isRtl
      ? `إزالة ${product.name} من المفضلة`
      : `Remove ${product.name} from wishlist`
    : isRtl
      ? `إضافة ${product.name} إلى المفضلة`
      : `Add ${product.name} to wishlist`

  const cartButtonNode = (
    <button
      type="button"
      disabled={!inStock || isCartPending}
      onClick={hasVariants ? undefined : handleDirectAddToCart}
      aria-label={cartButtonAriaLabel}
      aria-busy={isCartPending}
      className={cn(
        "relative z-20 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground outline-none transition hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95 disabled:pointer-events-none disabled:bg-muted disabled:text-muted-foreground motion-reduce:transition-none",
        !hasVariants && "pointer-events-auto"
      )}
    >
      {isCartPending ? (
        <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
      ) : (
        <PlusIcon aria-hidden="true" className="size-4.5" />
      )}
    </button>
  )

  return (
    <article className="group relative flex h-full flex-col">
      {/* الحلقة تظهر حول البطاقة عند التركيز على رابط المنتج من لوحة المفاتيح */}
      <div className="relative aspect-square overflow-hidden rounded-3xl bg-muted/60 group-has-[h3_a:focus-visible]:ring-2 group-has-[h3_a:focus-visible]:ring-ring">
        {showImage ? (
          <Image
            src={imageUrl}
            alt={product.name}
            fill
            sizes="(min-width: 1280px) 300px, (min-width: 768px) 25vw, 50vw"
            onError={() => setFailedImageUrl(imageUrl)}
            className={cn(
              "object-cover transition-transform duration-700 ease-out group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none",
              !inStock && "opacity-40 grayscale"
            )}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground/30">
            <ImageIcon aria-hidden="true" className="size-10 stroke-1" />
          </div>
        )}

        {/* زر القلب للمفضلة */}
        <button
          type="button"
          aria-pressed={wishlisted}
          aria-busy={wishlistBusy}
          aria-label={wishlistButtonAriaLabel}
          disabled={wishlistBusy}
          onClick={handleWishlistClick}
          className={cn(
            "absolute inset-e-2.5 top-2.5 z-20 flex size-9 items-center justify-center rounded-full bg-background/70 text-foreground/70 outline-none backdrop-blur-md transition hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:opacity-60 motion-reduce:transition-none",
            wishlisted && "text-destructive hover:text-destructive"
          )}
        >
          <HeartIcon
            aria-hidden="true"
            className={cn("size-4", wishlisted && "fill-current")}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col px-1 pt-3 sm:pt-4">
        {/* سطر واحد: نفاد المخزون أهم من الخصم. ارتفاعه ثابت لتتحاذى البطاقات */}
        <p
          className={cn(
            "h-4 truncate text-xs leading-4 font-medium",
            inStock ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {!inStock
            ? t("OUT_OF_STOCK_BADGE")
            : discountPercent > 0
              ? t("DISCOUNT_BADGE", {
                  percent: format.number(discountPercent / 100, {
                    style: "percent",
                  }),
                })
              : null}
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-10 text-sm leading-5 font-medium text-foreground sm:min-h-12 sm:text-base sm:leading-6">
          {/* after يمدّ مساحة النقر لتشمل البطاقة كلها */}
          <Link
            href={productHref}
            className="outline-none after:absolute after:inset-0 after:z-10"
          >
            <bdi>{product.name.trim()}</bdi>
          </Link>
        </h3>

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            {price == null ? (
              <span className="text-sm text-muted-foreground">
                {t("PRICE_UNAVAILABLE")}
              </span>
            ) : (
              <>
                <span className="text-sm font-semibold text-foreground tabular-nums sm:text-base">
                  <span className="sr-only">{t("CURRENT_PRICE_LABEL")} </span>
                  <bdi>{formatPrice(price)}</bdi>
                </span>
                {hasDiscount && (
                  <del className="text-xs text-muted-foreground tabular-nums">
                    <span className="sr-only">{t("OLD_PRICE_LABEL")} </span>
                    <bdi>{formatPrice(compareAtPrice)}</bdi>
                  </del>
                )}
              </>
            )}
          </div>

          {hasVariants && inStock ? (
            <div className="relative z-20 shrink-0">
              <QuickShopPicker
                productId={product.id}
                productName={product.name.trim()}
                product={product}
                isRtl={isRtl}
                formatPrice={formatPrice}
              >
                {cartButtonNode}
              </QuickShopPicker>
            </div>
          ) : (
            cartButtonNode
          )}
        </div>
      </div>
    </article>
  )
}
