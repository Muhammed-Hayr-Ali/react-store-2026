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
  onQuantityChange: (
    itemId: string,
    quantity: number,
    serverQty: number
  ) => void
  onRemove: (itemId: string) => void
  onFlush: () => void
}

function QuantityInput({
  qty,
  maxStock,
  serverQty,
  ariaLabel,
  onCommit,
}: {
  qty: number
  maxStock: number
  serverQty: number
  ariaLabel: string
  onCommit: (nextQty: number, serverQty: number) => void
}) {
  const [draftText, setDraftText] = React.useState(String(qty))

  const clampQuantity = (raw: number) => {
    const safe = Number.isFinite(raw) ? Math.floor(raw) : serverQty
    const bounded = Math.max(1, safe)
    return maxStock < Infinity
      ? Math.min(bounded, Math.max(1, maxStock))
      : bounded
  }

  const commit = () => {
    const trimmed = draftText.trim()
    if (!trimmed) {
      setDraftText(String(qty))
      return
    }
    const nextQty = clampQuantity(Number(trimmed))
    setDraftText(String(nextQty))
    if (nextQty !== qty) {
      onCommit(nextQty, serverQty)
    }
  }

  return (
    <input
      type="number"
      inputMode="numeric"
      min={1}
      max={maxStock < Infinity ? Math.max(1, maxStock) : undefined}
      value={draftText}
      aria-label={ariaLabel}
      onChange={(e) => {
        const nextText = e.target.value
        setDraftText(nextText)
        const parsed = Number(nextText)
        if (nextText.trim() !== "" && Number.isFinite(parsed) && parsed >= 1) {
          const bounded = clampQuantity(parsed)
          if (bounded !== qty) {
            onCommit(bounded, serverQty)
          }
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          commit()
          e.currentTarget.blur()
        }
      }}
      className="h-9 w-11 shrink-0 [appearance:textfield] border-x border-border/80 bg-background px-1 text-center text-sm font-normal text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
    />
  )
}

function CartItemRow({
  item,
  qty,
  isPending,
  onQuantityChange,
  onRemove,
  onFlush,
}: CartItemRowProps) {
  const t = useTranslations("Cart")
  const { formatRawPrice, currencySymbol } = useCurrency()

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

      <div className="flex min-w-0 flex-1 items-start justify-between gap-4 py-1 text-start">
        <div className="min-w-0 flex-1 space-y-0.5">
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

        <div className="flex w-29 shrink-0 flex-col items-stretch gap-2">
          {lineTotalInCents > 0 && (
            <div className="flex h-9 w-full items-center justify-center rounded-md border border-border/80 bg-background px-3.5 text-sm font-normal text-foreground tabular-nums">
              <span className="inline-flex items-baseline gap-0.5 text-xs font-semibold text-foreground tabular-nums sm:text-[13px]">
                <bdi>{formatRawPrice(lineTotalInCents)}</bdi>
                <bdi className="text-[10px] font-normal text-muted-foreground sm:text-[11px]">
                  {currencySymbol}
                </bdi>
              </span>
            </div>
          )}

          <div
            role="group"
            aria-label={t("QUANTITY")}
            className="inline-flex h-9 w-full items-center justify-between overflow-hidden rounded-md border border-border/80 bg-background"
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              disabled={qty >= maxStock}
              aria-label={t("INCREASE_QUANTITY")}
              onClick={() => onQuantityChange(item.id, qty + 1, item.quantity)}
              className="h-9 flex-1 rounded-none p-0 text-sm font-normal text-foreground hover:bg-muted/50"
            >
              <PlusIcon aria-hidden="true" className="size-3.5 stroke-[1.75]" />
            </Button>

            <QuantityInput
              key={`${item.id}-${qty}`}
              qty={qty}
              maxStock={maxStock}
              serverQty={item.quantity}
              ariaLabel={t("QUANTITY")}
              onCommit={(nextQty) =>
                onQuantityChange(item.id, nextQty, item.quantity)
              }
            />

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
              className="h-9 flex-1 rounded-none p-0 text-sm font-normal text-foreground hover:bg-muted/50"
            >
              <MinusIcon
                aria-hidden="true"
                className="size-3.5 stroke-[1.75]"
              />
            </Button>
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isPending}
            onClick={() => onRemove(item.id)}
            className="h-9 w-full border-border/80 bg-background text-sm font-normal text-destructive hover:bg-destructive/5 hover:text-destructive"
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

      <div className="grid grid-cols-1 items-start gap-6 border-t border-border/60 pt-6 lg:grid-cols-12 lg:gap-10 lg:pt-8">
        <ul className="min-w-0 divide-y divide-border/50 lg:col-span-8">
          {items.map((item) => (
            <CartItemRow
              key={item.id}
              item={item}
              qty={drafts[item.id] ?? item.quantity}
              isPending={isPending}
              onQuantityChange={setQuantity}
              onRemove={remove}
              onFlush={flush}
            />
          ))}
        </ul>

        <aside className="rounded-md bg-muted p-4 sm:p-5 lg:sticky lg:top-32 lg:col-span-4">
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
