/**
 * @file components/product-details/details/product-actions.tsx
 * @role Apple-inspired minimalist product action bar with quantity selection, add-to-cart, and wishlist toggle.
 * @inputs productId, variant, isProductActive
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  PlusIcon,
  MinusIcon,
  LoaderCircleIcon,
  HeartIcon,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { useWishlist } from "@/lib/context/wishlist-context"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { cn } from "@/lib/utils"
import { isVariantOutOfStock, type SellableItem } from "./variant-utils"
import { CartIcon } from "@/components/shared/icons"

interface ProductActionsProps {
  productId: string
  variant: SellableItem & { pricing_currency?: PricingCurrency | null }
  isProductActive: boolean
}

export function ProductActions({
  productId,
  variant,
  isProductActive,
}: ProductActionsProps) {
  const tActErr = useTranslations("ActionErrors")
  const t = useTranslations("ProductDetails")
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const { addItem, isPending } = useCart()
  const { toSypPrice } = useCurrency()
  const { isInWishlist, toggleWishlist, isWishlistPending } = useWishlist()

  const [quantity, setQuantity] = React.useState(1)

  const barRef = React.useRef<HTMLDivElement>(null)
  const [isFloating, setIsFloating] = React.useState(false)

  React.useEffect(() => {
    const bar = barRef.current
    if (!bar) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        const rootBottom = entry.rootBounds?.bottom ?? window.innerHeight
        setIsFloating(
          entry.intersectionRatio < 1 &&
            entry.boundingClientRect.bottom > rootBottom
        )
      },
      { rootMargin: "0px 0px -13px 0px", threshold: [0, 1] }
    )

    observer.observe(bar)
    return () => observer.disconnect()
  }, [])

  const itemKey = variant.variantId ?? productId
  const [prevItemKey, setPrevItemKey] = React.useState(itemKey)
  if (prevItemKey !== itemKey) {
    setPrevItemKey(itemKey)
    setQuantity(1)
  }

  const isOutOfStock = isVariantOutOfStock(variant)
  const isDisabled = !isProductActive || isOutOfStock || isPending
  const maxQuantity = variant.track_inventory
    ? variant.stock_quantity
    : Number.POSITIVE_INFINITY

  const safeQuantity = isOutOfStock ? 0 : Math.min(quantity, maxQuantity)
  const resolvedUnitPrice = toSypPrice({
    price: variant.price,
    pricingCurrency: variant.pricing_currency,
  })
  const hasValidUnitPrice = Number.isFinite(resolvedUnitPrice)
  const totalPrice = hasValidUnitPrice ? resolvedUnitPrice * safeQuantity : NaN
  const hasValidTotal = Number.isFinite(totalPrice)

  const wishlisted = isInWishlist(productId)
  const wishlistBusy = isWishlistPending(productId)

  const handleAddToCart = React.useCallback(async () => {
    if (isDisabled) return
    await addItem({
      product_id: productId,
      ...(variant.variantId ? { variant_id: variant.variantId } : {}),
      quantity: safeQuantity,
    })
  }, [addItem, isDisabled, productId, safeQuantity, variant.variantId])

  const handleToggleWishlist = React.useCallback(async () => {
    if (wishlistBusy) return

    const result = await toggleWishlist(productId)
    if (!result.success) {
      toast.error(tActErr(result.error ?? "UNEXPECTED_ERROR"))
    }
  }, [productId, tActErr, toggleWishlist, wishlistBusy])

  const handleIncreaseQuantity = React.useCallback(() => {
    if (isDisabled || safeQuantity >= maxQuantity) return
    setQuantity((prev) => Math.min(maxQuantity, Math.max(1, prev) + 1))
  }, [isDisabled, maxQuantity, safeQuantity])

  const handleDecreaseQuantity = React.useCallback(() => {
    if (isDisabled || safeQuantity <= 1) return
    setQuantity((prev) => Math.max(1, Math.min(maxQuantity, prev) - 1))
  }, [isDisabled, maxQuantity, safeQuantity])

  React.useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return

      const activeElement = document.activeElement as HTMLElement | null
      if (
        activeElement &&
        (activeElement.tagName === "INPUT" ||
          activeElement.tagName === "TEXTAREA" ||
          activeElement.tagName === "SELECT" ||
          activeElement.isContentEditable)
      ) {
        return
      }

      if (
        event.key === "+" ||
        event.key === "=" ||
        event.code === "NumpadAdd"
      ) {
        if (isDisabled || safeQuantity >= maxQuantity) return
        event.preventDefault()
        handleIncreaseQuantity()
      } else if (
        event.key === "-" ||
        event.key === "_" ||
        event.code === "NumpadSubtract"
      ) {
        if (isDisabled || safeQuantity <= 1) return
        event.preventDefault()
        handleDecreaseQuantity()
      } else if (event.key === "Enter" || event.code === "NumpadEnter") {
        if (activeElement?.getAttribute("aria-pressed") !== null) return
        if (activeElement?.tagName === "A") return
        if (isDisabled) return
        event.preventDefault()
        void handleAddToCart()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [
    handleAddToCart,
    handleDecreaseQuantity,
    handleIncreaseQuantity,
    isDisabled,
    maxQuantity,
    safeQuantity,
  ])

  const buttonLabel = !isProductActive
    ? t("UNAVAILABLE_PRODUCT")
    : isOutOfStock
      ? t("OUT_OF_STOCK_BUTTON")
      : isPending
        ? t("ADDING_TO_CART")
        : t("ADD_TO_CART")

  const wishlistLabel = wishlisted
    ? t("REMOVE_FROM_WISHLIST")
    : t("ADD_TO_WISHLIST")

  return (
    <div
      ref={barRef}
      className="pointer-events-none sticky bottom-3 z-30 flex h-14 items-center justify-center md:static"
    >
      <div
        data-floating={isFloating}
        className={cn(
          "pointer-events-auto flex w-full max-w-full items-center gap-2 border border-transparent transition-all duration-300 ease-out motion-reduce:transition-none",
          isFloating &&
            "max-md:max-w-76 max-md:gap-0 max-md:rounded-xl max-md:border-border/50 max-md:bg-background/70 max-md:p-1 max-md:shadow-[0_10px_28px_-6px_rgb(0_0_0/0.14),inset_0_1px_0_0_rgb(255_255_255/0.35)] max-md:backdrop-blur-2xl max-md:backdrop-saturate-150 dark:max-md:bg-background/60"
        )}
      >
        <Button
          type="button"
          size="lg"
          className={cn(
            "h-12 min-w-0 flex-1 gap-2 rounded-lg px-4 text-sm font-semibold active:scale-[0.99]",
            isFloating &&
              "max-md:h-10 max-md:justify-center max-md:bg-transparent max-md:px-2 max-md:font-medium max-md:text-foreground max-md:hover:bg-muted/60"
          )}
          disabled={isDisabled}
          aria-busy={isPending}
          onClick={handleAddToCart}
        >
          <span className="flex min-w-0 items-center gap-2 text-xs">
            {isPending ? (
              <LoaderCircleIcon className="size-4 shrink-0 animate-spin" />
            ) : (
              <CartIcon
                className={cn(
                  "size-4 shrink-0",
                  isFloating ? "text-foreground" : "text-background"
                )}
              />
            )}
            <span className="truncate">{buttonLabel}</span>
          </span>
          {!isDisabled && (
            <span
              className={cn(
                "hidden shrink-0 items-baseline gap-1 tabular-nums md:inline-flex",
                isFloating && "max-md:hidden"
              )}
            >
              <bdi>{hasValidTotal ? totalPrice : "—"}</bdi>
              {hasValidTotal && (
                <span className="text-xs font-normal opacity-80">
                  {currencySymbol}
                </span>
              )}
            </span>
          )}
        </Button>

        <div
          className={cn(
            "flex h-12 shrink-0 items-center rounded-lg bg-muted px-1",
            isFloating &&
              "max-md:h-7 max-md:rounded-none max-md:border-s max-md:border-border/60 max-md:bg-transparent max-md:ps-1 max-md:pe-0"
          )}
        >
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleIncreaseQuantity}
            disabled={isDisabled || safeQuantity >= maxQuantity}
            className={cn("size-9 rounded-md", isFloating && "max-md:size-8")}
            aria-label={t("INCREASE_QUANTITY")}
          >
            <PlusIcon className="size-3.5" />
          </Button>
          <span
            aria-live="polite"
            aria-label={`${t("QUANTITY")}: ${safeQuantity}`}
            className={cn(
              "w-7 text-center text-sm font-semibold tabular-nums",
              isFloating && "max-md:w-5"
            )}
          >
            {safeQuantity}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleDecreaseQuantity}
            disabled={isDisabled || safeQuantity <= 1}
            className={cn("size-9 rounded-md", isFloating && "max-md:size-8")}
            aria-label={t("DECREASE_QUANTITY")}
          >
            <MinusIcon className="size-3.5" />
          </Button>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-pressed={wishlisted}
          aria-busy={wishlistBusy}
          aria-label={wishlistLabel}
          disabled={wishlistBusy}
          onClick={handleToggleWishlist}
          className={cn(
            "size-12 shrink-0 rounded-lg bg-muted text-foreground transition-colors hover:bg-muted/80 active:scale-[0.98]",
            wishlisted && "text-destructive hover:text-destructive",
            isFloating &&
              "max-md:ms-1 max-md:size-9 max-md:bg-transparent max-md:hover:bg-transparent"
          )}
        >
          {wishlistBusy ? (
            <LoaderCircleIcon
              aria-hidden="true"
              className="size-4 animate-spin"
            />
          ) : (
            <HeartIcon
              aria-hidden="true"
              className={cn(
                "size-5 transition-transform duration-200",
                wishlisted && "scale-105 fill-current"
              )}
            />
          )}
        </Button>
      </div>
    </div>
  )
}