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
import type { CartDisplayItem } from "@/lib/actions/cart/types"
import { Button } from "@/components/ui/button"

interface CartItemRowProps {
  item: CartDisplayItem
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
  const maxStock = item.track_inventory ? item.stock_quantity : Infinity
  const lineTotalInCents = item.price * qty
  const productHref = item.product_slug
    ? `/product/${item.product_slug}`
    : APP_ROUTES.HOME
  const subtitleText =
    item.variant_name || (item.sku ? `SKU: ${item.sku}` : null)

  return (
    <li className="flex gap-3 py-4 sm:gap-5 sm:py-5">
      <Link
        href={productHref}
        onClick={onFlush}
        className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/40 sm:size-24"
      >
        {item.image_url ? (
          <Image
            src={item.image_url}
            alt={item.product_name}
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
              <bdi>{item.product_name}</bdi>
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
                  : onQuantityChange(item.id, qty - 1, item.quantity)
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
              disabled={qty >= maxStock}
              aria-label={t("INCREASE_QUANTITY")}
              onClick={() => onQuantityChange(item.id, qty + 1, item.quantity)}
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

  React.useEffect(() => () => flush(), [flush])

  const items: CartDisplayItem[] = cart?.items ?? []

  const hasPendingChanges = items.some(
    (item) => drafts[item.id] !== undefined && drafts[item.id] !== item.quantity
  )
  const isCheckoutDisabled = isPending || hasPendingChanges

  const subtotalInCents = items.reduce((acc, item) => {
    const qty = drafts[item.id] ?? item.quantity
    return acc + item.price * qty
  }, 0)

  const handleWhatsAppOrder = () => {
    flush()
    const lines = items.map((item) => {
      const qty = drafts[item.id] ?? item.quantity
      const variantText = item.variant_name ? ` (${item.variant_name})` : ""
      return `- ${item.product_name}${variantText} × ${qty}`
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
      <div className="flex min-h-[50vh] w-full flex-col items-center justify-center text-center">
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
    <div className="w-full">
      <header className="mb-4 flex items-end justify-between gap-3 sm:mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {t("CART_TITLE")}
        </h1>
        <Button size="lg" asChild variant="outline">
          <Link href={APP_ROUTES.HOME}>{t("CONTINUE_SHOPPING")}</Link>
        </Button>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-10 border-t border-border/60 pt-6 lg:pt-8">
        <ul className="min-w-0 divide-y divide-border/50  lg:col-span-8">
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