"use client"

/**
 * @file components/store/home/latest-products/product-card.tsx
 * @description Product card with default image, description excerpt, compact discount badge with lightning icon, wishlist toggle, cart/quick-shop action, and currency-converted price.
 */

import * as React from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "@/i18n/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import {
  HeartIcon,
  ImageIcon,
  Loader2Icon,
  PlusIcon,
  ZapIcon,
} from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCurrency } from "@/lib/context/currency-context"
import { useCart } from "@/lib/context/cart-context"
import { useWishlist } from "@/lib/context/wishlist-context"
import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"
import { QuickShopPicker } from "./quick-shop-picker"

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
  const format = useFormatter()
  const router = useRouter()
  const { formatPrice } = useCurrency()
  const { addItem } = useCart()
  const { isInWishlist, toggleWishlist, isWishlistPending } = useWishlist()

  const [failedImageUrl, setFailedImageUrl] = React.useState<string | null>(
    null
  )
  const [isAdding, setIsAdding] = React.useState(false)

  const isRtl = locale.startsWith("ar")
  const productHref = `/product/${product.slug}`
  const trimmedName = product.name.trim()

  const description = product.description?.trim()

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
  const isCartButtonDisabled = !inStock || isAdding

  const showLoginRequiredToast = (action: "wishlist" | "cart") => {
    toast.error(
      action === "wishlist"
        ? t("LOGIN_REQUIRED_WISHLIST")
        : t("LOGIN_REQUIRED_CART"),
      {
        action: {
          label: t("SIGN_IN_ACTION"),
          onClick: () => router.push(APP_ROUTES.AUTH.LOGIN),
        },
      }
    )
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
        showLoginRequiredToast("wishlist")
        return
      }

      toast.error(t("WISHLIST_UPDATE_ERROR"))
    }
  }

  const handleDirectAddToCart = async (
    event: React.MouseEvent<HTMLButtonElement>
  ) => {
    event.preventDefault()
    event.stopPropagation()
    if (isCartButtonDisabled) return

    setIsAdding(true)
    try {
      const result = await addItem({
        product_id: product.id,
        quantity: 1,
      })
      if (!result.success) {
        if (isAuthError(result.error)) {
          showLoginRequiredToast("cart")
          return
        }

        toast.error(t("ADD_TO_CART_ERROR"))
      }
    } catch {
      toast.error(t("ADD_TO_CART_UNEXPECTED_ERROR"))
    } finally {
      setIsAdding(false)
    }
  }

  const cartButtonAriaLabel = hasVariants
    ? t("SELECT_OPTIONS_ARIA", { name: trimmedName })
    : t("ADD_TO_CART_ARIA", { name: trimmedName })

  const wishlistButtonAriaLabel = wishlisted
    ? t("REMOVE_FROM_WISHLIST_ARIA", { name: trimmedName })
    : t("ADD_TO_WISHLIST_ARIA", { name: trimmedName })

  const cartButtonNode = (
    <button
      type="button"
      disabled={isCartButtonDisabled}
      onClick={hasVariants ? undefined : handleDirectAddToCart}
      aria-label={cartButtonAriaLabel}
      aria-disabled={isCartButtonDisabled}
      aria-busy={isAdding}
      className={cn(
        "relative z-20 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground transition outline-none hover:bg-primary/85 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none",
        !inStock && "bg-muted text-muted-foreground",
        !hasVariants && !isCartButtonDisabled && "pointer-events-auto"
      )}
    >
      {isAdding ? (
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
            alt={trimmedName}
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

        {/* شارة خصم مصغّرة مع أيقونة البرق فوق الصورة */}
        {inStock && discountPercent > 0 && (
          <span className="pointer-events-none absolute inset-s-2.5 top-2.5 z-10 inline-flex items-center gap-0.5 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] text-white">
            <ZapIcon aria-hidden="true" className="size-2.5 shrink-0" />
            <span>
              {t("DISCOUNT_BADGE", {
                percent: format.number(discountPercent / 100, {
                  style: "percent",
                }),
              })}
            </span>
          </span>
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
            "absolute inset-e-2.5 top-2.5 z-20 flex size-9 items-center justify-center rounded-full bg-background/70 text-foreground/70 backdrop-blur-md transition outline-none hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring active:scale-95 disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none",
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
        {/* سطر ثابت الارتفاع لحالة نفاد المخزون */}
        <p className="h-4 truncate text-xs leading-4 font-medium text-muted-foreground">
          {!inStock ? t("OUT_OF_STOCK_BADGE") : null}
        </p>

        <h3 className="mt-1 line-clamp-2 text-sm leading-5 font-medium text-foreground sm:text-base sm:leading-6">
          {/* after يمدّ مساحة النقر لتشمل البطاقة كلها */}
          <Link
            href={productHref}
            className="outline-none after:absolute after:inset-0 after:z-10"
          >
            <bdi>{trimmedName}</bdi>
          </Link>
        </h3>

        {/* مقتطف من الوصف: dir="auto" يضبط الاتجاه حسب لغة النص */}
        {description && (
          <p
            dir="auto"
            className={cn(
              "mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground sm:text-[13px]",
              isRtl ? "text-right" : "text-left"
            )}
          >
            {description}
          </p>
        )}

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
                productName={trimmedName}
                product={product}
                formatPrice={formatPrice}
                isAdding={isAdding}
                onAddingChange={setIsAdding}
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
