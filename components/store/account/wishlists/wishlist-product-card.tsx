"use client"

/**
 * @file components/store/account/wishlists/wishlist-product-card.tsx
 * @role Compact product card for a saved wishlist item with direct add-to-cart and remove actions.
 * @inputs item: WishlistProductItem, onRemoved: (productId: string) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Loader2Icon, ShoppingBag, Trash2Icon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link, useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCurrency } from "@/lib/context/currency-context"
import { useCart } from "@/lib/context/cart-context"
import { removeFromWishlist } from "@/lib/actions/wishlists/mutations/remove-from-wishlist"
import type { WishlistProductItem } from "@/lib/actions/wishlists/types"
import { Button } from "@/components/ui/button"
import { CartIcon } from "@/components/shared/icons"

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
  const router = useRouter()
  const { formatPrice } = useCurrency()
  const { addItem } = useCart()
  const [isRemoving, startRemoveTransition] = React.useTransition()
  const [isAddingToCart, setIsAddingToCart] = React.useState(false)

  const product = item.product
  if (!product) return null

  const trimmedName = product.name.trim()
  const productHref = product.slug
    ? `/product/${product.slug}`
    : APP_ROUTES.HOME
  const inStock =
    !product.track_inventory ||
    (typeof product.stock_quantity === "number" && product.stock_quantity > 0)

  const handleAddToCart = async () => {
    if (!inStock || isAddingToCart) return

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
      const result = await removeFromWishlist({ product_id: item.product_id })
      if (result.success) {
        onRemoved(item.product_id)
        router.refresh()
      }
    })
  }

  return (
    <article className="group flex flex-col justify-between gap-2.5 rounded-xl border border-border/70 bg-card p-2.5 transition-colors hover:border-border">
      <div className="space-y-2">
        <Link
          href={productHref}
          className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-muted/20 p-2.5"
        >
          {product.default_image_url ? (
            <Image
              src={product.default_image_url}
              alt={trimmedName}
              width={180}
              height={180}
              unoptimized
              className="size-full object-contain transition-transform duration-200 ease-in-out group-hover:scale-105"
            />
          ) : (
            <ShoppingBag
              aria-hidden="true"
              className="size-6 text-muted-foreground/45"
            />
          )}
        </Link>

        <div className="space-y-0.5 text-start">
          <Link
            href={productHref}
            className="line-clamp-2 text-xs font-medium leading-snug text-foreground transition-colors hover:text-primary"
          >
            <bdi>{trimmedName}</bdi>
          </Link>

          <div className="flex items-center justify-between gap-1.5 pt-0.5">
            {product.price > 0 && (
              <p className="text-xs font-semibold text-foreground tabular-nums">
                <bdi>{formatPrice(product.price)}</bdi>
              </p>
            )}

            {!inStock && (
              <span className="text-[11px] text-muted-foreground">
                {t("OUT_OF_STOCK")}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
        <Button
          type="button"
          size="icon"
          variant={inStock ? "secondary" : "destructive"}
          disabled={!inStock || isAddingToCart}
          aria-busy={isAddingToCart}
          aria-label={tProduct("ADD_TO_CART_ARIA", { name: trimmedName })}
          onClick={handleAddToCart}
          className={cn("hover:bg-primary/10 active:scale-95")}
        >
          {isAddingToCart ? (
            <Loader2Icon
              aria-hidden="true"
              className="size-4 animate-spin text-primary"
            />
          ) : (
            <CartIcon className="size-5 text-foreground transition-colors hover:text-primary" />
          )}
        </Button>

        <Button
          type="button"
          size="icon"
          variant="secondary"
          disabled={isRemoving}
          aria-busy={isRemoving}
          aria-label="REMOVE_FROM_WISHLIST"
          onClick={handleRemove}
          className={cn(
            "text-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95"
          )}
        >
          {isRemoving ? (
            <Loader2Icon
              aria-hidden="true"
              className="size-4 animate-spin text-destructive"
            />
          ) : (
            <Trash2Icon
              aria-hidden="true"
              className="size-4 transition-colors"
            />
          )}
        </Button>
      </div>
    </article>
  )
}