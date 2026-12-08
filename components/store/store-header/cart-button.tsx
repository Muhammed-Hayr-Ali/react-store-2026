"use client"

import * as React from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { ShoppingBag, XIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Link, usePathname } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { useIsMobile } from "@/hooks/use-mobile"
import { useDebouncedCartQuantity } from "@/hooks/use-debounced-cart-quantity"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import { focusRing, headerActionClass } from "./store-header-shared"

interface CartButtonProps {
  variant?: "header" | "sticky"
  className?: string
}

interface HeaderCartImage {
  url?: string | null
  is_primary?: boolean | null
}

interface HeaderCartProduct {
  name?: string | null
  slug?: string | null
  product_images?: HeaderCartImage[] | null
}

interface HeaderCartVariant {
  price?: number | string | null
  sku?: string | null
  track_inventory?: boolean | null
  stock_quantity?: number | null
}

interface RawHeaderCartItem {
  id?: string | null
  quantity?: number | string | null
  product_name?: string | null
  product_slug?: string | null
  image_url?: string | null
  resolved_image_url?: string | null
  price?: number | string | null
  sku?: string | null
  track_inventory?: boolean | null
  stock_quantity?: number | null
  products?: HeaderCartProduct | null
  product_variants?: HeaderCartVariant | null
}

interface NormalizedHeaderCartItem {
  id: string
  quantity: number
  productName: string
  productSlug: string
  imageUrl: string | null
  unitPriceInCents: number
  sku: string | null
  trackInventory: boolean
  stockQuantity: number | null
}

function normalizeHeaderCartItem(
  raw: unknown
): NormalizedHeaderCartItem | null {
  if (!raw || typeof raw !== "object") return null
  const item = raw as RawHeaderCartItem

  const products = item.products ?? null
  const variantInfo = item.product_variants ?? null

  const productImages: HeaderCartImage[] = Array.isArray(
    products?.product_images
  )
    ? (products?.product_images ?? [])
    : []

  const primaryOrFirstImage =
    productImages.find((img) => Boolean(img?.is_primary) && Boolean(img?.url))
      ?.url ??
    productImages.find((img) => Boolean(img?.url))?.url ??
    null

  const imageUrl: string | null =
    item.image_url ?? item.resolved_image_url ?? primaryOrFirstImage

  const productName = String(item.product_name ?? products?.name ?? "")
  const productSlug = String(item.product_slug ?? products?.slug ?? "")
  const unitPriceInCents = Number(item.price ?? variantInfo?.price ?? 0) || 0
  const sku = item.sku ?? variantInfo?.sku ?? null
  const trackInventory = Boolean(
    item.track_inventory ?? variantInfo?.track_inventory ?? false
  )
  const rawStock = item.stock_quantity ?? variantInfo?.stock_quantity
  const stockQuantity = typeof rawStock === "number" ? rawStock : null

  return {
    id: String(item.id ?? ""),
    quantity: Number(item.quantity ?? 1) || 1,
    productName,
    productSlug,
    imageUrl,
    unitPriceInCents,
    sku,
    trackInventory,
    stockQuantity,
  }
}

function CartBadge({ count, className }: { count: number; className: string }) {
  if (count <= 0) return null
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-normal text-primary-foreground",
        className
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  )
}

interface CartPreviewItemProps {
  item: NormalizedHeaderCartItem
  quantity: number
  isPending: boolean
  removeLabel: string
  onRemove: (id: string) => void
  onClose: () => void
  formatPrice: (priceInCents: number) => string
}

function CartPreviewItem({
  item,
  quantity,
  isPending,
  removeLabel,
  onRemove,
  onClose,
  formatPrice,
}: CartPreviewItemProps) {
  return (
    <li className="flex items-center gap-3">
      <Link
        href={`/product/${item.productSlug}`}
        onClick={onClose}
        className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted/20 p-1"
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.productName}
            width={56}
            height={56}
            unoptimized
            className="size-full object-contain"
          />
        ) : (
          <ShoppingBag
            aria-hidden="true"
            className="size-5 text-muted-foreground/45"
          />
        )}
      </Link>

      <div className="min-w-0 flex-1 text-start">
        <Link
          href={`/product/${item.productSlug}`}
          onClick={onClose}
          className="line-clamp-2 text-xs leading-relaxed text-foreground transition-colors hover:text-primary"
        >
          {item.productName}
        </Link>

        {item.unitPriceInCents > 0 && (
          <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
            <bdi>
              {quantity} &times; {formatPrice(item.unitPriceInCents)}
            </bdi>
          </p>
        )}
      </div>

      <button
        type="button"
        disabled={isPending}
        aria-label={removeLabel}
        onClick={() => onRemove(item.id)}
        className="flex size-7 shrink-0 cursor-pointer items-center justify-center text-foreground/80 transition-colors hover:text-destructive disabled:opacity-50"
      >
        <XIcon aria-hidden="true" className="size-4 stroke-[1.75]" />
      </button>
    </li>
  )
}

const MAX_PREVIEW_ITEMS = 5

export function CartButton({ variant = "header", className }: CartButtonProps) {
  const t = useTranslations("StoreHeader")
  const tCart = useTranslations("Cart")
  const pathname = usePathname()
  const isMobile = useIsMobile()

  const [open, setOpen] = React.useState(false)
  const { cart, totalItemsCount, updateItemQuantity, removeItem, isPending } =
    useCart()
  const { formatPrice } = useCurrency()
  const { drafts, remove, flush } = useDebouncedCartQuantity({
    updateItemQuantity,
    removeItem,
  })

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) flush()
    setOpen(nextOpen)
  }

  const closeMenu = () => handleOpenChange(false)

  const isCartOrCheckoutPage =
    pathname === APP_ROUTES.CART ||
    pathname.startsWith(`${APP_ROUTES.CART}/`) ||
    pathname.startsWith("/checkout")

  const cartLabel = t("cartAriaLabel")
  const cartItems = cart?.items

  const items = React.useMemo<NormalizedHeaderCartItem[]>(() => {
    if (!Array.isArray(cartItems)) return []
    return cartItems
      .map(normalizeHeaderCartItem)
      .filter((item): item is NormalizedHeaderCartItem => item !== null)
  }, [cartItems])

  const recentItems = React.useMemo(
    () => items.slice(-MAX_PREVIEW_ITEMS),
    [items]
  )

  const subtotalInCents: number = items.reduce((acc, item) => {
    const quantity = drafts[item.id] ?? item.quantity
    return acc + item.unitPriceInCents * quantity
  }, 0)

  const buttonContent =
    variant === "sticky" ? (
      <>
        <ShoppingBag aria-hidden="true" className="size-5" />
        <CartBadge count={totalItemsCount} className="inset-e-1 top-1" />
      </>
    ) : (
      <>
        <span className="relative">
          <ShoppingBag aria-hidden="true" className="size-5 lg:size-4" />
          <CartBadge count={totalItemsCount} className="-inset-e-2 -top-1.5" />
        </span>
        <span className="hidden lg:inline">{t("cart")}</span>
      </>
    )

  const triggerClassName =
    variant === "sticky"
      ? cn(
          "relative -me-2.5 flex size-10 shrink-0 items-center justify-center rounded-xl text-foreground transition-colors hover:bg-muted/60 hover:text-primary",
          focusRing,
          className
        )
      : cn(headerActionClass, className)

  const triggerButton = (
    <button type="button" aria-label={cartLabel} className={triggerClassName}>
      {buttonContent}
    </button>
  )

  if (isCartOrCheckoutPage) {
    return (
      <Link
        href={APP_ROUTES.CART}
        aria-label={cartLabel}
        className={triggerClassName}
      >
        {buttonContent}
      </Link>
    )
  }

  const renderPreviewList = () => {
    if (recentItems.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
          <ShoppingBag
            aria-hidden="true"
            className="size-7 text-muted-foreground/45"
          />
          <p className="text-xs text-muted-foreground">{tCart("EMPTY_CART")}</p>
        </div>
      )
    }

    return (
      <ul className="space-y-3">
        {recentItems.map((item) => (
          <CartPreviewItem
            key={item.id}
            item={item}
            quantity={drafts[item.id] ?? item.quantity}
            isPending={isPending}
            removeLabel={tCart("REMOVE_ITEM")}
            onRemove={remove}
            onClose={closeMenu}
            formatPrice={formatPrice}
          />
        ))}
      </ul>
    )
  }

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>

        <BottomSheetContent ariaLabel={cartLabel}>
          <BottomSheetHeader>
            <BottomSheetTitle className="font-normal">
              {tCart("CART_TITLE")}
            </BottomSheetTitle>
          </BottomSheetHeader>

          <BottomSheetBody>{renderPreviewList()}</BottomSheetBody>

          <BottomSheetFooter className="flex flex-col gap-3">
            {items.length > 0 && subtotalInCents > 0 && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="text-foreground tabular-nums">
                  {formatPrice(subtotalInCents)}
                </bdi>
              </div>
            )}

            <Button asChild className="h-9 w-full">
              <Link href={APP_ROUTES.CART} onClick={closeMenu}>
                {tCart("VIEW_FULL_CART")}
              </Link>
            </Button>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{triggerButton}</PopoverTrigger>

      <PopoverContent
        dir="rtl"
        align="end"
        sideOffset={8}
        className="w-84 rounded-lg border-border/60 bg-background p-4 text-right font-normal shadow-xl"
      >
        <div className="mb-1.5 flex items-center justify-between">
          <h3 className="text-sm font-normal text-foreground">
            {tCart("CART_TITLE")}
          </h3>
        </div>

        {recentItems.length === 0 ? (
          renderPreviewList()
        ) : (
          <>
            {renderPreviewList()}

            {subtotalInCents > 0 && (
              <div className="mt-3 flex items-center justify-start gap-1.5 text-xs text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="text-foreground tabular-nums">
                  {formatPrice(subtotalInCents)}
                </bdi>
              </div>
            )}

            <div className="mt-1 flex flex-col items-start text-xs">
              <Link
                href={APP_ROUTES.CART}
                onClick={closeMenu}
                className="text-primary transition-opacity hover:opacity-80"
              >
                {tCart("VIEW_FULL_CART")}
              </Link>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}
