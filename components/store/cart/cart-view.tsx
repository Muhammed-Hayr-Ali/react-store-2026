"use client"

import * as React from "react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import {
  Loader2Icon,
  MessageCircleIcon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
} from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { useDebouncedCartQuantity } from "@/hooks/use-debounced-cart-quantity"
import { Button } from "@/components/ui/button"

interface RawCartImage {
  url?: string | null
  is_primary?: boolean | null
}

interface RawCartProduct {
  name?: string | null
  slug?: string | null
  product_images?: RawCartImage[] | null
}

interface RawCartVariant {
  name?: string | null
  title?: string | null
  price?: number | string | null
  sku?: string | null
  track_inventory?: boolean | null
  stock_quantity?: number | null
  attributes?: Record<string, unknown> | null
}

interface RawCartItem {
  id?: string | null
  product_id?: string | null
  variant_id?: string | null
  quantity?: number | string | null
  product_name?: string | null
  product_slug?: string | null
  variant_name?: string | null
  variant_title?: string | null
  image_url?: string | null
  resolved_image_url?: string | null
  price?: number | string | null
  line_total?: number | string | null
  sku?: string | null
  track_inventory?: boolean | null
  stock_quantity?: number | null
  products?: RawCartProduct | null
  product_variants?: RawCartVariant | null
}

interface NormalizedCartItem {
  id: string
  quantity: number
  productName: string
  productSlug: string
  variantName: string | null
  imageUrl: string | null
  unitPriceInCents: number
  sku: string | null
  trackInventory: boolean
  stockQuantity: number | null
}

function extractAttributeValues(attrs: unknown): string | null {
  if (!attrs || typeof attrs !== "object" || Array.isArray(attrs)) {
    return null
  }
  const values = Object.values(attrs)
    .filter((v) => v !== null && v !== undefined)
    .map((v) => String(v).trim())
    .filter(Boolean)
  return values.length > 0 ? values.join(" · ") : null
}

function normalizeCartItem(raw: unknown): NormalizedCartItem | null {
  if (!raw || typeof raw !== "object") return null
  const item = raw as RawCartItem

  const products = item.products ?? null
  const variant = item.product_variants ?? null

  const images: RawCartImage[] = Array.isArray(products?.product_images)
    ? (products?.product_images ?? [])
    : []

  const primaryOrFirstImage =
    images.find((img) => Boolean(img?.is_primary) && Boolean(img?.url))?.url ??
    images.find((img) => Boolean(img?.url))?.url ??
    null

  const id = String(item.id ?? "").trim()
  if (!id) return null

  const rawStock = item.stock_quantity ?? variant?.stock_quantity

  const resolvedVariantName =
    item.variant_name?.trim() ||
    item.variant_title?.trim() ||
    variant?.name?.trim() ||
    variant?.title?.trim() ||
    extractAttributeValues(variant?.attributes) ||
    null

  return {
    id,
    quantity: Math.max(1, Number(item.quantity ?? 1) || 1),
    productName: String(item.product_name ?? products?.name ?? ""),
    productSlug: String(item.product_slug ?? products?.slug ?? ""),
    variantName: resolvedVariantName,
    imageUrl: item.image_url ?? item.resolved_image_url ?? primaryOrFirstImage,
    unitPriceInCents: Number(item.price ?? variant?.price ?? 0) || 0,
    sku: item.sku ?? variant?.sku ?? null,
    trackInventory: Boolean(
      item.track_inventory ?? variant?.track_inventory ?? false
    ),
    stockQuantity: typeof rawStock === "number" ? rawStock : null,
  }
}

interface CartItemRowProps {
  item: NormalizedCartItem
  qty: number
  isPending: boolean
  formatPrice: (value: number) => string
  onQuantityChange: (itemId: string, quantity: number, serverQty: number) => void
  onRemove: (itemId: string) => void
  onFlush: () => void
}

function CartItemRow({
  item,
  qty,
  isPending,
  formatPrice,
  onQuantityChange,
  onRemove,
  onFlush,
}: CartItemRowProps) {
  const t = useTranslations("Cart")
  const serverQty = item.quantity
  const maxStock =
    item.trackInventory && item.stockQuantity !== null
      ? item.stockQuantity
      : Infinity
  const canIncrease = qty < maxStock
  const lineTotalInCents = item.unitPriceInCents * qty
  const productHref = item.productSlug
    ? `/product/${item.productSlug}`
    : APP_ROUTES.HOME

  const subtitleText =
    item.variantName || (item.sku ? `SKU: ${item.sku}` : null)

  return (
    <li className="flex gap-3 py-4 sm:gap-5 sm:py-5">
      <Link
        href={productHref}
        onClick={onFlush}
        className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/40 sm:size-24"
      >
        {item.imageUrl ? (
          <Image
            src={item.imageUrl}
            alt={item.productName}
            width={96}
            height={96}
            unoptimized
            className="size-full object-cover"
          />
        ) : (
          <ShoppingBagIcon
            aria-hidden="true"
            className="size-5 text-muted-foreground/40"
          />
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col justify-between gap-2 text-start">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <Link
              href={productHref}
              onClick={onFlush}
              className="line-clamp-2 text-sm leading-snug font-medium text-foreground"
            >
              <bdi>{item.productName}</bdi>
            </Link>
            {subtitleText && (
              <p className="line-clamp-1 text-xs text-muted-foreground">
                <bdi>{subtitleText}</bdi>
              </p>
            )}
          </div>

          {lineTotalInCents > 0 && (
            <bdi className="shrink-0 text-sm font-medium text-foreground tabular-nums">
              {formatPrice(lineTotalInCents)}
            </bdi>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t("QUANTITY")}
            className="inline-flex items-center rounded-md border border-border/60 bg-muted/40"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={qty <= 1 && isPending}
              aria-label={t("DECREASE_QUANTITY")}
              onClick={() =>
                qty <= 1
                  ? onRemove(item.id)
                  : onQuantityChange(item.id, qty - 1, serverQty)
              }
              className="size-7"
            >
              <MinusIcon aria-hidden="true" className="size-3" />
            </Button>
            <span className="min-w-6 text-center text-xs font-medium tabular-nums">
              {qty}
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={!canIncrease}
              aria-label={t("INCREASE_QUANTITY")}
              onClick={() => onQuantityChange(item.id, qty + 1, serverQty)}
              className="size-7"
            >
              <PlusIcon aria-hidden="true" className="size-3" />
            </Button>
          </div>

          <Button
            type="button"
            variant="link"
            size="xs"
            disabled={isPending}
            onClick={() => onRemove(item.id)}
            className="h-auto px-0 text-xs font-normal text-primary"
          >
            {t("REMOVE_ITEM")}
          </Button>
        </div>
      </div>
    </li>
  )
}

export function CartView() {
  const t = useTranslations("Cart")
  const { cart, updateItemQuantity, removeItem, isPending } = useCart()
  const { formatPrice } = useCurrency()

  const { drafts, setQuantity, remove, flush } = useDebouncedCartQuantity({
    updateItemQuantity,
    removeItem,
  })

  React.useEffect(() => {
    return () => {
      flush()
    }
  }, [flush])

  const cartItems = cart?.items

  const items = React.useMemo<NormalizedCartItem[]>(() => {
    if (!Array.isArray(cartItems)) return []
    return cartItems
      .map(normalizeCartItem)
      .filter((item): item is NormalizedCartItem => item !== null)
  }, [cartItems])

  const hasPendingChanges = React.useMemo(
    () =>
      items.some(
        (item) =>
          drafts[item.id] !== undefined && drafts[item.id] !== item.quantity
      ),
    [items, drafts]
  )

  const isCheckoutDisabled = isPending || hasPendingChanges

  const subtotalInCents = React.useMemo(
    () =>
      items.reduce((acc, item) => {
        const qty = drafts[item.id] ?? item.quantity
        return acc + item.unitPriceInCents * qty
      }, 0),
    [items, drafts]
  )

  const handleWhatsAppOrder = () => {
    flush()
    const lines = items.map((item) => {
      const qty = drafts[item.id] ?? item.quantity
      const variantText = item.variantName ? ` (${item.variantName})` : ""
      return `- ${item.productName}${variantText} × ${qty}`
    })
    const message = [
      t("WHATSAPP_GREETING"),
      ...lines,
      `${t("TOTAL")}: ${formatPrice(subtotalInCents)}`,
    ].join("\n")

    window.open(
      `https://wa.me/?text=${encodeURIComponent(message)}`,
      "_blank",
      "noopener,noreferrer"
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex min-h-[50vh] w-full flex-col items-center justify-center py-12 text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          {t("emptyTitle")}
        </h1>
        <p className="mt-2 max-w-xs text-sm text-muted-foreground">
          {t("emptyDescription")}
        </p>
        <Button asChild className="mt-6 h-10 px-6 text-sm">
          <Link href={APP_ROUTES.HOME}>{t("CONTINUE_SHOPPING")}</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full py-6 sm:py-10">
      <header className="mb-4 flex items-end justify-between gap-3 sm:mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {t("CART_TITLE")}
        </h1>
        <Button
          asChild
          variant="link"
          size="xs"
          className="h-auto px-0 text-xs font-normal text-primary"
        >
          <Link href={APP_ROUTES.HOME}>{t("CONTINUE_SHOPPING")}</Link>
        </Button>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10">
        <ul className="min-w-0 divide-y divide-border/50 border-t border-border/50 lg:col-span-8">
          {items.map((item) => (
            <CartItemRow
              key={item.id}
              item={item}
              qty={drafts[item.id] ?? item.quantity}
              isPending={isPending}
              formatPrice={formatPrice}
              onQuantityChange={setQuantity}
              onRemove={remove}
              onFlush={flush}
            />
          ))}
        </ul>

        <aside className="rounded-2xl bg-muted/40 p-4 sm:p-5 lg:sticky lg:top-28 lg:col-span-4">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            {t("ORDER_SUMMARY")}
          </h2>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">{t("SUBTOTAL")}</dt>
              <dd>
                <bdi className="text-foreground tabular-nums">
                  {formatPrice(subtotalInCents)}
                </bdi>
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">{t("DELIVERY")}</dt>
              <dd className="text-muted-foreground">
                {t("DELIVERY_BY_ADDRESS")}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border/60 pt-3">
            <span className="text-sm font-semibold text-foreground">
              {t("TOTAL")}
            </span>
            <bdi className="text-base font-semibold text-foreground tabular-nums">
              {formatPrice(subtotalInCents)}
            </bdi>
          </div>

          <div className="mt-5 space-y-2">
            {isCheckoutDisabled ? (
              <Button
                type="button"
                disabled
                aria-busy="true"
                className="h-10 w-full gap-1.5 text-sm font-normal disabled:opacity-60"
              >
                <Loader2Icon
                  aria-hidden="true"
                  className="size-3.5 animate-spin"
                />
                <span>{t("UPDATING_CART")}</span>
              </Button>
            ) : (
              <Button
                asChild
                onClick={() => flush()}
                className="h-10 w-full text-sm font-normal"
              >
                <Link href="/checkout">{t("PROCEED_TO_CHECKOUT")}</Link>
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              disabled={isCheckoutDisabled}
              onClick={handleWhatsAppOrder}
              className="h-10 w-full gap-1.5 border-emerald-600/40 bg-background text-xs font-medium text-emerald-700 hover:border-emerald-600/70 hover:bg-emerald-500/10 hover:text-emerald-800 disabled:opacity-40 dark:border-emerald-500/40 dark:text-emerald-400 dark:hover:bg-emerald-500/15"
            >
              <MessageCircleIcon aria-hidden="true" className="size-4" />
              <span>{t("ORDER_VIA_WHATSAPP")}</span>
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}