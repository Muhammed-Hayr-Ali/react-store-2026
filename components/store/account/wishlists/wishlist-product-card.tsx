"use client"

/**
 * @file components/store/account/wishlists/wishlist-product-card.tsx
 * @role Product card for a saved wishlist item with add-to-cart and remove actions.
 * @inputs item: WishlistProductItem, onRemoved: (productId: string) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import { ShoppingBag, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { Link, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { removeFromWishlist } from "@/lib/actions/wishlists/mutations/remove-from-wishlist"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { WishlistProductItem } from "@/lib/actions/wishlists/types"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { CartIcon } from "@/components/shared/icons"
import { StorageImage } from "@/components/shared/storage-image"
import { useWishlist } from "@/lib/context/wishlist-context"

interface WishlistProductCardProps {
  item: WishlistProductItem
  onRemoved: (productId: string) => void
}

export function WishlistProductCard({
  item,
  onRemoved,
}: WishlistProductCardProps) {
  const t = useTranslations("Wishlists")
  const tProduct = useTranslations("LatestProducts")
  const tErrors = useTranslations("ActionErrors")
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const router = useRouter()
  const { addItem } = useCart()
  const { toSypPrice, getDiscount } = useCurrency()
  const [isRemoving, startRemoveTransition] = React.useTransition()
  const [isAddingToCart, setIsAddingToCart] = React.useState(false)
  const { toggleWishlist } = useWishlist()
  const tActErr = useTranslations("ActionErrors")

  const product = item.product
  if (!product) return null

  const trimmedName = product.name.trim()
  const productHref = product.slug
    ? `/product/${product.slug}`
    : APP_ROUTES.HOME
  const isAvailable =
    Boolean(product.is_active) &&
    (!product.track_inventory ||
      (typeof product.stock_quantity === "number" &&
        product.stock_quantity > 0))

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
  const hasDiscount =
    discount !== null &&
    Number.isFinite(resolvedCompareAt) &&
    resolvedCompareAt > resolvedPrice

  const handleAddToCart = async () => {
    if (!isAvailable || isAddingToCart) return

    setIsAddingToCart(true)
    try {
      await addItem({
        product_id: product.id,
        variant_id: null,
        quantity: 1,
      })
    } finally {
      setIsAddingToCart(false)
    }
  }

  const handleRemove = () => {
    startRemoveTransition(async () => {
      try {
        const result = await removeFromWishlist({
          product_id: item.product_id,
        })

        // العنصر غير الموجود يعني أنه حُذف مسبقاً، فنزيله من الواجهة أيضاً
        if (!result.success && result.error !== "WISHLIST_ITEM_NOT_FOUND") {
          toast.error(tErrors(getActionErrorKey(result.error)))
          return
        }

        onRemoved(item.product_id)
        toast.success(t("REMOVE_SUCCESS"))
        router.refresh()
      } catch {
        toast.error(tErrors("GENERIC_ERROR"))
      }
    })
  }

  const handleClick = async () => {
    const result = await toggleWishlist(item.product_id)
    if (!result.success) {
      toast.error(tActErr(result.error ?? "UNEXPECTED_ERROR"))
    }
  }

  return (
    <article className="group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-border/70 bg-card transition-shadow hover:shadow-sm">
      <div className="relative aspect-square w-full overflow-hidden bg-muted/30">
        <Link
          href={productHref}
          tabIndex={-1}
          aria-hidden="true"
          className={`flex size-full items-center justify-center ${
            isAvailable ? "" : "opacity-50"
          }`}
        >
          {product.default_image_url ? (
            <StorageImage
              src={product.default_image_url}
              bucket="public"
              alt=""
              width={240}
              height={240}
              unoptimized
              className="size-full object-cover transition-transform duration-200 ease-in-out group-hover:scale-105"
            />
          ) : (
            <ShoppingBag className="size-8 text-muted-foreground/45" />
          )}
        </Link>

        {discount !== null && discount > 0 && (
          <span className="absolute inset-s-2 top-2 rounded-full bg-destructive px-2 py-0.5 text-[10px] font-semibold text-white shadow-xs">
            {isRtl ? `خصم \u2066${discount}%\u2069` : `-${discount}%`}
          </span>
        )}

        <Button
          type="button"
          size="icon-sm"
          variant="outline"
          disabled={isRemoving}
          aria-busy={isRemoving}
          aria-label={t("REMOVE_ARIA", { name: trimmedName })}
          onClick={handleRemove}
          className="absolute inset-e-2 top-2 rounded-full bg-background/90 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
        >
          {isRemoving ? (
            <Spinner className="size-4" />
          ) : (
            <Trash2Icon aria-hidden="true" className="size-4" />
          )}
        </Button>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-3">
        <Link
          href={productHref}
          className="line-clamp-2 min-h-10 text-sm leading-5 font-medium text-foreground transition-colors hover:text-primary"
        >
          <bdi>{trimmedName}</bdi>
        </Link>

        <div className="mt-auto flex min-h-5 flex-wrap items-baseline gap-x-2">
          {product.price != null && (
            <p className="inline-flex items-baseline gap-1 text-sm font-bold text-foreground tabular-nums">
              <bdi>{hasValidPrice ? resolvedPrice : "—"}</bdi>
              {hasValidPrice && (
                <span className="text-[11px] font-medium text-muted-foreground">
                  {currencySymbol}
                </span>
              )}
            </p>
          )}
          {hasDiscount && (
            <p className="inline-flex items-baseline gap-0.5 text-xs text-muted-foreground tabular-nums line-through">
              <bdi>{resolvedCompareAt}</bdi>
              <span>{currencySymbol}</span>
            </p>
          )}
        </div>

        <Button
          type="button"
          size="sm"
          variant={isAvailable ? "default" : "secondary"}
          disabled={!isAvailable || isAddingToCart}
          aria-busy={isAddingToCart}
          aria-label={
            isAvailable
              ? tProduct("ADD_TO_CART_ARIA", { name: trimmedName })
              : undefined
          }
          onClick={handleAddToCart}
          className="mt-1 h-9 w-full px-2 text-xs"
        >
          {isAddingToCart ? (
            <Spinner className="size-4" />
          ) : (
            isAvailable && <CartIcon className="size-4" />
          )}
          <span className="truncate">
            {t(isAvailable ? "ADD_TO_CART" : "OUT_OF_STOCK")}
          </span>
        </Button>
      </div>
    </article>
  )
}
