"use client"

import * as React from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import { Minus, Plus, ShoppingBag, Trash2, XIcon } from "lucide-react"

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

/** شارة عدد السلة: تختفي عند الصفر وتُختصر فوق 99 */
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
  const { drafts, setQuantity, remove, flush } = useDebouncedCartQuantity({
    updateItemQuantity,
    removeItem,
  })

  // عند إغلاق اللوحة (أو الانتقال منها) نرسل التعديلات المؤجلة فوراً
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) flush()
    setOpen(nextOpen)
  }

  // إذا كان المستخدم في صفحة السلة أو إتمام الطلب، نبقيه رابطاً مباشراً دون فتح لوحة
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

  // آخر 5 عناصر تمت إضافتها للعرض في المعاينة السريعة
  const recentItems = React.useMemo(
    () => items.slice(-MAX_PREVIEW_ITEMS),
    [items]
  )

  // الأسعار مخزنة بالسنتات، فتمرر إلى formatPrice كما هي (محسوبة على كامل السلة)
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

  // داخل صفحة السلة أو إتمام الطلب: رابط مباشر دون تكرار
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

  // على الجوال: BottomSheet مريح للمس
  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{triggerButton}</BottomSheetTrigger>

        <BottomSheetContent ariaLabel={cartLabel}>
          <BottomSheetHeader>
            <div className="flex items-center gap-2">
              <BottomSheetTitle className="font-normal">
                {t("cart")}
              </BottomSheetTitle>
              {totalItemsCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs text-primary">
                  {totalItemsCount}
                </span>
              )}
            </div>
          </BottomSheetHeader>

          <BottomSheetBody>
            {recentItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2.5 py-10 text-center">
                <ShoppingBag
                  aria-hidden="true"
                  className="size-9 text-muted-foreground/50"
                />
                <p className="text-sm text-muted-foreground">
                  {tCart("EMPTY_CART")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border/50">
                {recentItems.map((item) => {
                  const serverQty = item.quantity
                  const qty = drafts[item.id] ?? serverQty
                  const maxStock =
                    item.trackInventory && item.stockQuantity !== null
                      ? item.stockQuantity
                      : Infinity
                  const canIncrease = qty < maxStock

                  return (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 py-3.5 first:pt-0 last:pb-0"
                    >
                      <Link
                        href={`/product/${item.productSlug}`}
                        onClick={() => handleOpenChange(false)}
                        className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/50 bg-muted/40"
                      >
                        {item.imageUrl ? (
                          <Image
                            src={item.imageUrl}
                            alt={item.productName}
                            width={56}
                            height={56}
                            unoptimized
                            className="size-full object-cover"
                          />
                        ) : (
                          <ShoppingBag
                            aria-hidden="true"
                            className="size-5 text-muted-foreground/50"
                          />
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/product/${item.productSlug}`}
                          onClick={() => handleOpenChange(false)}
                          className="block truncate text-sm font-normal text-foreground transition-colors hover:text-primary"
                        >
                          {item.productName}
                        </Link>

                        <div className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                          {item.unitPriceInCents > 0 && (
                            <bdi className="font-mono text-foreground/85 tabular-nums">
                              {formatPrice(item.unitPriceInCents)}
                            </bdi>
                          )}
                          {item.sku && (
                            <span className="truncate font-mono text-[11px] text-muted-foreground/80">
                              {item.sku}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background p-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={qty <= 1 && isPending}
                          aria-label={tCart("DECREASE_QUANTITY")}
                          onClick={() =>
                            qty <= 1
                              ? remove(item.id)
                              : setQuantity(item.id, qty - 1, serverQty)
                          }
                        >
                          {qty <= 1 ? (
                            <Trash2 className="text-destructive" />
                          ) : (
                            <Minus />
                          )}
                        </Button>

                        <span className="min-w-7 text-center text-sm font-medium tabular-nums">
                          {qty}
                        </span>

                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          disabled={!canIncrease}
                          aria-label={tCart("INCREASE_QUANTITY")}
                          onClick={() =>
                            setQuantity(item.id, qty + 1, serverQty)
                          }
                        >
                          <Plus />
                        </Button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            )}
          </BottomSheetBody>

          <BottomSheetFooter className="flex flex-col gap-3">
            {items.length > 0 && subtotalInCents > 0 && (
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="font-mono text-base font-medium text-foreground tabular-nums">
                  {formatPrice(subtotalInCents)}
                </bdi>
              </div>
            )}

            <Button asChild className="h-9 w-full">
              <Link
                href={APP_ROUTES.CART}
                onClick={() => handleOpenChange(false)}
              >
                {tCart("VIEW_FULL_CART")}
              </Link>
            </Button>
          </BottomSheetFooter>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  // على سطح المكتب: Popover متوازن ومطابق لاتجاه RTL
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
          <div className="flex flex-col items-center justify-center gap-2 py-6 text-center">
            <ShoppingBag
              aria-hidden="true"
              className="size-7 text-muted-foreground/45"
            />
            <p className="text-xs text-muted-foreground">
              {tCart("EMPTY_CART")}
            </p>
          </div>
        ) : (
          <>
            <ul className="space-y-3">
              {recentItems.map((item) => {
                const qty = drafts[item.id] ?? item.quantity

                return (
                  <li key={item.id} className="flex items-center gap-3">
                    <Link
                      href={`/product/${item.productSlug}`}
                      onClick={() => handleOpenChange(false)}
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
                        onClick={() => handleOpenChange(false)}
                        className="line-clamp-2 text-xs leading-relaxed text-foreground transition-colors hover:text-primary"
                      >
                        {item.productName}
                      </Link>

                      {item.unitPriceInCents > 0 && (
                        <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
                          <bdi>
                            {qty} &times; {formatPrice(item.unitPriceInCents)}
                          </bdi>
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={isPending}
                      aria-label={tCart("REMOVE_ITEM")}
                      onClick={() => remove(item.id)}
                      className="flex size-7 shrink-0 cursor-pointer items-center justify-center text-foreground/80 transition-colors hover:text-destructive disabled:opacity-50"
                    >
                      <XIcon
                        aria-hidden="true"
                        className="size-4 stroke-[1.75]"
                      />
                    </button>
                  </li>
                )
              })}
            </ul>

            {subtotalInCents > 0 && (
              <div className="mt-3 flex items-center justify-start gap-1.5 text-xs text-muted-foreground">
                <span>{tCart("SUBTOTAL")}</span>
                <bdi className="text-foreground tabular-nums">
                  {formatPrice(subtotalInCents)}
                </bdi>
              </div>
            )}

            <div className="mt-1 flex flex-col items-start gap-2.5 text-xs">
              <Link
                href={APP_ROUTES.CART}
                onClick={() => handleOpenChange(false)}
                className="text-primary transition-opacity hover:opacity-80"
              >
                {tCart("VIEW_FULL_CART")}
              </Link>

              <Link
                href="/checkout"
                onClick={() => handleOpenChange(false)}
                className="text-primary transition-opacity hover:opacity-80"
              >
                {tCart("PROCEED_TO_CHECKOUT")}
              </Link>
            </div>
          </>
        )}
      </PopoverContent>
    </Popover>
  )
}