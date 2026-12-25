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
import { Button } from "@/components/ui/button"
import { FALLBACK_IMAGE_SRC } from "@/lib/config/app_config"

const INPUT_DEBOUNCE_MS = 1000

interface CartItemRowProps {
  item: CartDisplayItem
  qty: number
  isPending: boolean
  currencySymbol: string
  resolvedUnitPrice: number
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
  onFlush,
}: {
  qty: number
  maxStock: number
  serverQty: number
  ariaLabel: string
  onCommit: (nextQty: number, serverQty: number) => void
  onFlush: () => void
}) {
  const [draftText, setDraftText] = React.useState(String(qty))
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const debounceTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  )

  const clampQuantity = React.useCallback(
    (raw: number) => {
      const safe = Number.isFinite(raw) ? Math.floor(raw) : serverQty
      const bounded = Math.max(1, safe)
      return maxStock < Infinity
        ? Math.min(bounded, Math.max(1, maxStock))
        : bounded
    },
    [maxStock, serverQty]
  )

  const clearDebounce = React.useCallback(() => {
    if (debounceTimerRef.current !== null) {
      clearTimeout(debounceTimerRef.current)
      debounceTimerRef.current = null
    }
  }, [])

  React.useEffect(() => {
    if (document.activeElement !== inputRef.current) {
      setDraftText(String(qty))
    }
  }, [qty])

  React.useEffect(() => () => clearDebounce(), [clearDebounce])

  const scheduleCommit = (nextQty: number) => {
    clearDebounce()
    if (nextQty === qty) return
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null
      onCommit(nextQty, serverQty)
    }, INPUT_DEBOUNCE_MS)
  }

  const commitImmediate = () => {
    clearDebounce()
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
    onFlush()
  }

  return (
    <input
      ref={inputRef}
      type="number"
      inputMode="numeric"
      min={1}
      max={maxStock < Infinity ? Math.max(1, maxStock) : undefined}
      value={draftText}
      aria-label={ariaLabel}
      onChange={(e) => {
        const nextText = e.target.value
        setDraftText(nextText)
        const trimmed = nextText.trim()
        if (!trimmed) {
          clearDebounce()
          return
        }
        const parsed = Number(trimmed)
        if (Number.isFinite(parsed) && parsed >= 1) {
          scheduleCommit(clampQuantity(parsed))
        }
      }}
      onBlur={commitImmediate}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault()
          commitImmediate()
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
  currencySymbol,
  resolvedUnitPrice,
  onQuantityChange,
  onRemove,
  onFlush,
}: CartItemRowProps) {
  const t = useTranslations("Cart")

  const maxStock = item.track_inventory ? item.stock_quantity : Infinity
  const hasValidUnitPrice = Number.isFinite(resolvedUnitPrice)
  const lineTotal = hasValidUnitPrice ? resolvedUnitPrice * qty : NaN
  const hasValidLineTotal = Number.isFinite(lineTotal) && lineTotal > 0

  const productHref = item.product_slug
    ? `/product/${item.product_slug}`
    : APP_ROUTES.HOME
  const variantName = item.variant_name?.trim()
  const sku = item.sku?.trim()

  return (
    <li className="@container py-6 sm:py-8">
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] grid-rows-[auto_1fr] gap-x-3 gap-y-1.5 @sm:gap-x-4 @xl:gap-x-8">
        <Link
          href={productHref}
          onClick={onFlush}
          className="group col-start-1 row-span-2 row-start-1 flex size-20 items-center justify-center overflow-hidden rounded-[40%] bg-muted/50 corner-squircle @sm:size-24 @xl:size-28"
        >
          {item.image_url ? (
            <Image
              src={item.image_url}
              alt={item.product_name}
              width={112}
              height={112}
              unoptimized
              className="size-full object-cover object-center transition-transform duration-200 group-hover:scale-105"
              onError={(e) => {
                if (e.currentTarget.src.endsWith(FALLBACK_IMAGE_SRC)) return
                e.currentTarget.src = FALLBACK_IMAGE_SRC
              }}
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
          {(variantName || sku) && (
            <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              {variantName && (
                <span className="max-w-full truncate font-medium text-foreground">
                  <bdi>{variantName}</bdi>
                </span>
              )}
              {sku && (
                <span className="font-mono tabular-nums">
                  {variantName && "· "}
                  <bdi>{sku}</bdi>
                </span>
              )}
            </p>
          )}
        </div>

        <p className="col-start-3 row-start-1 inline-flex h-7 items-center gap-1 self-start justify-self-end rounded-md bg-secondary px-2 text-sm font-semibold tracking-tight whitespace-nowrap text-secondary-foreground tabular-nums @xl:text-base">
          <bdi>{hasValidLineTotal ? lineTotal : "—"}</bdi>
          {hasValidLineTotal && (
            <span className="text-[11px] font-medium text-muted-foreground">
              {currencySymbol}
            </span>
          )}
        </p>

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
            qty={qty}
            maxStock={maxStock}
            serverQty={item.quantity}
            ariaLabel={t("QUANTITY")}
            onCommit={(nextQty) =>
              onQuantityChange(item.id, nextQty, item.quantity)
            }
            onFlush={onFlush}
          />

          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            disabled={qty <= 1 || isPending}
            aria-label={t("DECREASE_QUANTITY")}
            onClick={() => onQuantityChange(item.id, qty - 1, item.quantity)}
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
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const { cart, updateItemQuantity, removeItem, isPending } = useCart()
  const { toSypPrice } = useCurrency()

  const { drafts, setQuantity, remove, flush } = useDebouncedCartQuantity({
    updateItemQuantity,
    removeItem,
  })

  React.useEffect(() => () => flush(), [flush])

  const items = React.useMemo<CartDisplayItem[]>(
    () => cart?.items ?? [],
    [cart?.items]
  )

  const hasPendingChanges = items.some(
    (item) => drafts[item.id] !== undefined && drafts[item.id] !== item.quantity
  )
  const isCheckoutDisabled = isPending || hasPendingChanges

  const subtotal = React.useMemo(() => {
    if (items.length === 0) return 0
    return items.reduce((sum, item) => {
      const qty = drafts[item.id] ?? item.quantity
      const unitPriceSyp = toSypPrice({
        price: item.price,
        pricingCurrency: item.pricing_currency,
      })
      if (!Number.isFinite(unitPriceSyp)) return sum
      return sum + unitPriceSyp * qty
    }, 0)
  }, [drafts, items, toSypPrice])

  const hasValidSubtotal = Number.isFinite(subtotal)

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
          {items.map((item) => {
            const resolvedUnitPrice = toSypPrice({
              price: item.price,
              pricingCurrency: item.pricing_currency,
            })

            return (
              <CartItemRow
                key={item.id}
                item={item}
                qty={drafts[item.id] ?? item.quantity}
                isPending={isPending}
                currencySymbol={currencySymbol}
                resolvedUnitPrice={resolvedUnitPrice}
                onQuantityChange={setQuantity}
                onRemove={remove}
                onFlush={flush}
              />
            )
          })}
        </ul>

        <aside className="rounded-2xl bg-muted/60 p-4 sm:p-5 lg:sticky lg:top-22 lg:col-span-4">
          <h2 className="text-sm font-semibold tracking-tight text-foreground">
            {t("ORDER_SUMMARY")}
          </h2>

          <dl className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("SUBTOTAL")}</dt>
              <dd className="inline-flex items-baseline gap-1 font-medium text-foreground tabular-nums">
                <bdi>{hasValidSubtotal ? subtotal : "—"}</bdi>
                {hasValidSubtotal && (
                  <span className="text-[11px] text-muted-foreground">
                    {currencySymbol}
                  </span>
                )}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">{t("DELIVERY")}</dt>
              <dd className="text-muted-foreground">
                {t("DELIVERY_BY_ADDRESS")}
              </dd>
            </div>
          </dl>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3.5">
            <span className="text-sm font-semibold text-foreground">
              {t("TOTAL")}
            </span>
            <span className="inline-flex items-baseline gap-1 text-base font-semibold text-foreground tabular-nums">
              <bdi>{hasValidSubtotal ? subtotal : "—"}</bdi>
              {hasValidSubtotal && (
                <span className="text-xs font-medium text-muted-foreground">
                  {currencySymbol}
                </span>
              )}
            </span>
          </div>

          <div className="mt-5">
            {isCheckoutDisabled ? (
              <Button
                type="button"
                disabled
                aria-busy="true"
                className="h-10 w-full gap-1.5 rounded-full text-sm font-normal disabled:opacity-60"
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
                className="h-10 w-full rounded-full text-sm font-normal"
              >
                <Link href={APP_ROUTES.CHECKOUT}>
                  {t("PROCEED_TO_CHECKOUT")}
                </Link>
              </Button>
            )}
          </div>
        </aside>
      </div>
    </div>
  )
}