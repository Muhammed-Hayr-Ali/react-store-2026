"use client"

import * as React from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import {
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
  Trash2Icon,
} from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { useDebouncedCartQuantity } from "@/hooks/use-debounced-cart-quantity"
import type { CartDisplayItem } from "@/lib/actions/cart/types"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { Button } from "@/components/ui/button"

const SYP_SYMBOL_AR = "ل.س"
const SYP_SYMBOL_EN = "SYP"

function normalizeCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

function formatSypAmount(amount: number, locale: string): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(safe)
}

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
      className="h-full w-7 shrink-0 [appearance:textfield] rounded-md bg-background px-1 text-center text-xs font-normal text-foreground tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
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
  const locale = useLocale()
  const { convertUsdToSyp, hasValidRate } = useCurrency()
  const currencySymbol = locale.startsWith("ar") ? SYP_SYMBOL_AR : SYP_SYMBOL_EN

  const itemCurrency = normalizeCurrency(
    (item as CartDisplayItem & { pricing_currency?: unknown }).pricing_currency
  )
  const rawPrice = Number(item.price) || 0
  const unitPriceSyp =
    itemCurrency === "USD" && hasValidRate
      ? convertUsdToSyp(rawPrice)
      : Math.round(rawPrice)

  const maxStock = item.track_inventory ? item.stock_quantity : Infinity
  const lineTotal = unitPriceSyp * qty
  const productHref = item.product_slug
    ? `/product/${item.product_slug}`
    : APP_ROUTES.HOME
  const subtitleText =
    item.variant_name || (item.sku ? `SKU: ${item.sku}` : null)

  return (
    <li className="@container py-6 sm:py-8">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_1fr] gap-x-3 gap-y-1.5 @sm:gap-x-4 @xl:gap-x-8">
        <Link
          href={productHref}
          onClick={onFlush}
          className="col-start-1 row-span-2 row-start-1 flex size-20 items-center justify-center overflow-hidden rounded-2xl bg-muted/50 @sm:size-24 @xl:size-28"
        >
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.product_name}
              width={112}
              height={112}
              unoptimized
              className="size-full object-cover"
            />
          ) : (
            <ShoppingBagIcon
              aria-hidden="true"
              className="size-7 stroke-[1.25] text-muted-foreground/40"
            />
          )}
        </Link>

        <div className="col-start-2 row-start-1 min-w-0 space-y-1 text-start">
          <Link
            href={productHref}
            onClick={onFlush}
            className="line-clamp-2 text-sm leading-snug font-semibold tracking-tight text-foreground hover:underline hover:underline-offset-4 @xl:text-base"
          >
            <bdi>{item.product_name}</bdi>
          </Link>
          {subtitleText && (
            <p className="line-clamp-1 text-xs text-muted-foreground">
              <bdi>{subtitleText}</bdi>
            </p>
          )}
        </div>

        {lineTotal > 0 && (
          <p className="col-start-3 row-start-1 inline-flex h-7 items-center gap-1 self-start justify-self-end rounded-md bg-secondary px-2 text-sm font-semibold tracking-tight whitespace-nowrap text-secondary-foreground tabular-nums @xl:text-base">
            <bdi>{formatSypAmount(lineTotal, locale)}</bdi>{" "}
            <bdi className="text-[10px] font-normal text-muted-foreground">
              {currencySymbol}
            </bdi>
          </p>
        )}

        <div
          role="group"
          aria-label={t("QUANTITY")}
          className="col-start-2 row-start-2 inline-flex h-7 shrink-0 items-center self-end justify-self-start rounded-md bg-secondary p-0.5"
        >
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={qty >= maxStock}
            aria-label={t("INCREASE_QUANTITY")}
            onClick={() => onQuantityChange(item.id, qty + 1, item.quantity)}
            className="size-6 rounded-md p-0 text-foreground hover:bg-background"
          >
            <PlusIcon aria-hidden="true" className="size-3 stroke-[1.75]" />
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
            className="size-6 rounded-md p-0 text-foreground hover:bg-background"
          >
            <MinusIcon aria-hidden="true" className="size-3 stroke-[1.75]" />
          </Button>
        </div>

        <Button
          type="button"
          size="icon"
          variant="secondary"
          disabled={isPending}
          aria-label={t("REMOVE_ITEM")}
          onClick={() => onRemove(item.id)}
          className="col-start-3 row-start-2 self-end justify-self-end text-foreground hover:bg-destructive/10 hover:text-destructive active:scale-95 @xl:w-auto @xl:px-3 @xl:text-xs"
        >
          <Trash2Icon
            aria-hidden="true"
            className="size-4 transition-colors @xl:hidden"
          />
          <span className="hidden @xl:inline">{t("REMOVE_ITEM")}</span>
        </Button>
      </div>
    </li>
  )
}

export function CartView() {
  const t = useTranslations("Cart")
  const locale = useLocale()
  const { cart, updateItemQuantity, removeItem, isPending } = useCart()
  const { convertUsdToSyp, hasValidRate } = useCurrency()

  const currencySymbol = locale.startsWith("ar") ? SYP_SYMBOL_AR : SYP_SYMBOL_EN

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

  const subtotalsByCurrency = items.reduce<Record<PricingCurrency, number>>(
    (acc, item) => {
      const currency = normalizeCurrency(
        (item as CartDisplayItem & { pricing_currency?: unknown })
          .pricing_currency
      )
      const qty = drafts[item.id] ?? item.quantity
      const rawPrice = Number(item.price) || 0
      const unitSyp =
        currency === "USD" && hasValidRate
          ? convertUsdToSyp(rawPrice)
          : Math.round(rawPrice)
      acc[currency] += unitSyp * qty
      return acc
    },
    { SYP: 0, USD: 0 }
  )

  const activeCurrencies = (["SYP", "USD"] as const).filter(
    (currency) => subtotalsByCurrency[currency] > 0
  )

  const renderTotals = (className: string) => {
    if (activeCurrencies.length === 0) {
      return (
        <bdi className={className}>
          {`${formatSypAmount(0, locale)} ${currencySymbol}`}
        </bdi>
      )
    }
    return (
      <div className="flex flex-col items-end gap-0.5">
        {activeCurrencies.map((currency) => (
          <bdi key={currency} className={className}>
            {`${formatSypAmount(subtotalsByCurrency[currency], locale)} ${currencySymbol}`}
          </bdi>
        ))}
      </div>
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

        <aside className="rounded-md bg-muted p-4 sm:p-5 lg:sticky lg:top-22 lg:col-span-4">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            {t("ORDER_SUMMARY")}
          </h2>

          <dl className="mt-4 space-y-2 text-xs">
            <div className="flex items-start justify-between gap-2">
              <dt className="text-muted-foreground">{t("SUBTOTAL")}</dt>
              <dd>{renderTotals("text-foreground tabular-nums")}</dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-muted-foreground">{t("DELIVERY")}</dt>
              <dd className="text-muted-foreground">
                {t("DELIVERY_BY_ADDRESS")}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-start justify-between gap-2 border-t border-border/60 pt-3">
            <span className="text-sm font-semibold text-foreground">
              {t("TOTAL")}
            </span>
            {renderTotals("text-base font-semibold text-foreground tabular-nums")}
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
                <Link href={APP_ROUTES.CHECKOUT}>{t("PROCEED_TO_CHECKOUT")}</Link>
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}