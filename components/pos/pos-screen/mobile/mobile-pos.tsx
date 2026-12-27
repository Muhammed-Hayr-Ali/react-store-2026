"use client"

/** Phone and tablet layout: scan or search on top, the order below it. */
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { Clock, LayoutGrid, Minus, Pause, Plus, Trash2 } from "lucide-react"
import { useFormatter, useLocale, useTranslations } from "next-intl"

import { CartIcon } from "@/components/shared/icons"

import { cartActions, useCheckout, useMoney, usePricing } from "../shared/hooks"
import {
  lineTotal,
  orderTotal,
  resolveLines,
  type CartLine,
  type Product,
} from "../shared/logic"
import type { PosController } from "../shared/use-pos-controller"
import { useVariantLabel } from "../shared/use-variant-label"
import { MobileCategoryBar } from "./category-bar"
import { MobileModal } from "./modal"
import { MobileNotice } from "./notice"
import { MobileProductCard } from "./product-card"
import { MobileScanner } from "./scanner"
import { MobileSearchBar } from "./search-bar"
import { MobileVariantPicker } from "./variant-picker"

const UNDO_MS = 5000

const STEP =
  "grid size-9 place-items-center rounded-full border border-border/70 bg-background/90 transition-colors active:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-25"

const CARD_ICON_TOOL =
  "relative grid size-9 shrink-0 place-items-center rounded-full bg-background/15 text-background transition-colors active:bg-background/25 disabled:opacity-30"

const PRODUCT_TINTS = [
  "bg-sky-500/[0.06] dark:bg-sky-400/[0.08]",
  "bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08]",
  "bg-amber-500/[0.07] dark:bg-amber-400/[0.08]",
  "bg-violet-500/[0.06] dark:bg-violet-400/[0.08]",
  "bg-rose-500/[0.06] dark:bg-rose-400/[0.08]",
  "bg-teal-500/[0.06] dark:bg-teal-400/[0.08]",
] as const

/** Deterministic soft tint per product id so items stay distinct without flicker. */
function productTint(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return PRODUCT_TINTS[hash % PRODUCT_TINTS.length]
}

/** Renders a formatted money string while keeping the currency suffix smaller. */
function MoneyValue({
  formatted,
  className = "",
}: {
  formatted: string
  className?: string
}) {
  const match = formatted.match(/^(.*?)\s*(ل\.س|SYP)$/u)
  if (!match) return <bdi className={className}>{formatted}</bdi>

  const [, amount, currency] = match
  return (
    <bdi className={`inline-flex items-baseline gap-1 ${className}`}>
      <span>{amount}</span>
      <span className="text-[0.55em] font-medium opacity-75">{currency}</span>
    </bdi>
  )
}

export function MobilePos({ pos }: { pos: PosController }) {
  const {
    catalog,
    lines,
    held,
    lastKey,
    notice,
    query,
    setQuery,
    submitSearch,
    searchRef,
    scannerOpen,
    toggleScanner,
    handleScannedCode,
    filter,
    changeFilter,
    visible,
    quantities,
    select,
    pickerProduct,
    closePicker,
    pickVariant,
  } = pos
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const format = useFormatter()
  const money = useMoney()
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()
  const { submitting, failed, checkout, resetFailed } = useCheckout(lines)

  const [productsOpen, setProductsOpen] = useState(false)
  const [heldOpen, setHeldOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [removed, setRemoved] = useState<CartLine | null>(null)
  const lastLineRef = useRef<HTMLLIElement>(null)

  const total = orderTotal(lines)
  const empty = lines.length === 0
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const hasSearch = query.trim() !== ""
  const searching = !scannerOpen && hasSearch

  useEffect(() => {
    lastLineRef.current?.scrollIntoView({ block: "nearest" })
  }, [lastKey, count])

  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removed])

  const setQuantity = (line: CartLine, quantity: number) => {
    resetFailed()
    cartActions.setQuantity(line.productId, line.variantId, quantity)
  }

  const undo = () => {
    if (!removed) return
    const current = lines.find((l) => l.key === removed.key)?.quantity ?? 0
    setQuantity(removed, current + removed.quantity)
    setRemoved(null)
  }

  // Leaving the camera on mobile starts from an empty search.
  const onToggleScanner = () => {
    if (scannerOpen) setQuery("")
    toggleScanner()
  }

  const grid = (onPick: (product: Product) => void): ReactNode =>
    visible.length > 0 ? (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {visible.map((product) => (
          <MobileProductCard
            key={product.id}
            product={product}
            inCart={quantities.get(product.id) ?? 0}
            onSelect={onPick}
          />
        ))}
      </div>
    ) : (
      <p className="py-16 text-center text-base text-muted-foreground">
        {catalog.productsFailed
          ? t("ERRORS.PRODUCTS")
          : hasSearch
            ? t("EMPTY.SEARCH")
            : t("EMPTY.CATALOG")}
      </p>
    )

  return (
    <>
      <div
        dir={dir}
        className="flex h-dvh w-full flex-col overflow-hidden bg-background text-start text-foreground"
      >
        <h1 className="sr-only">{t("META_TITLE")}</h1>

        <header className="shrink-0 bg-background/95 p-3 pb-2 backdrop-blur-xs">
          {scannerOpen ? (
            <MobileScanner
              active={!productsOpen}
              onStop={onToggleScanner}
              onDetected={handleScannedCode}
            />
          ) : (
            <MobileSearchBar
              inputRef={searchRef}
              value={query}
              scannerOpen={false}
              onToggleScanner={onToggleScanner}
              onChange={setQuery}
              onSubmit={submitSearch}
            />
          )}
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {catalog.productsFailed && (
            <p role="alert" className="p-3 text-sm text-destructive">
              {t("ERRORS.PRODUCTS")}
            </p>
          )}
          {searching ? (
            <div className="space-y-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {t("EMPTY.SEARCH")}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setQuery("")
                    changeFilter({ tab: "all" })
                  }}
                  className="h-9 rounded-full border border-border/70 bg-background px-3.5 text-xs font-medium text-foreground active:bg-muted"
                >
                  {t("ALL_PRODUCTS")}
                </button>
              </div>
              {grid((product) => {
                select(product)
                setQuery("")
              })}
            </div>
          ) : (
            <>
              <div className="sticky top-0 z-10 bg-background/95 px-3 py-2 backdrop-blur-xs">
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-foreground px-3.5 py-2.5 text-background">
                  <div className="flex min-w-0 items-baseline gap-4">
                    <MoneyValue
                      formatted={money(total)}
                      className="min-w-0 truncate text-2xl font-bold leading-none tabular-nums sm:text-3xl"
                    />
                    <span
                      aria-label={t("QUANTITY")}
                      className="inline-flex shrink-0 items-baseline gap-1.5 text-lg font-semibold leading-none opacity-85 tabular-nums sm:text-xl"
                    >
                      <span>{count}</span>
                      <span className="text-xs font-normal opacity-75">
                        منتج
                      </span>
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      disabled={empty || submitting}
                      aria-label={t("HOLD")}
                      title={t("HOLD")}
                      onClick={() => {
                        setRemoved(null)
                        cartActions.hold()
                      }}
                      className={CARD_ICON_TOOL}
                    >
                      <Pause aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      disabled={empty || submitting}
                      aria-label={
                        confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")
                      }
                      title={
                        confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")
                      }
                      onBlur={() => setConfirmClear(false)}
                      onClick={() => {
                        if (!confirmClear) return setConfirmClear(true)
                        setConfirmClear(false)
                        setRemoved(null)
                        resetFailed()
                        cartActions.clear()
                      }}
                      className={`${CARD_ICON_TOOL} ${
                        confirmClear && !empty
                          ? "bg-destructive text-white active:bg-destructive/90"
                          : ""
                      }`}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </button>
                    {held.length > 0 && (
                      <button
                        type="button"
                        aria-label={t("HELD_ORDERS")}
                        title={t("HELD_ORDERS")}
                        onClick={() => setHeldOpen(true)}
                        className={CARD_ICON_TOOL}
                      >
                        <Clock aria-hidden className="size-4" />
                        <span className="absolute -inset-e-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-background px-1 text-[10px] font-semibold tabular-nums text-foreground">
                          {held.length}
                        </span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {empty ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 py-12 text-center">
                  <div className="grid size-12 place-items-center rounded-full bg-muted/60">
                    <CartIcon
                      aria-hidden="true"
                      className="size-5 text-muted-foreground"
                    />
                  </div>
                  <p className="text-base font-semibold">{t("CART_EMPTY")}</p>
                  <p className="max-w-xs text-sm text-muted-foreground">
                    {t("CART_EMPTY_HINT")}
                  </p>
                </div>
              ) : (
                <ul className="space-y-1.5 px-3 pb-3 pt-1">
                  {[...lines].reverse().map((line) => {
                    const isLast = line.key === lastKey
                    return (
                      <li
                        key={line.key}
                        ref={isLast ? lastLineRef : undefined}
                        className={`scroll-mt-20 space-y-2 rounded-2xl px-3 py-2.5 transition-colors ${productTint(line.productId)}`}
                      >
                        <div className="flex items-baseline justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-baseline gap-1.5">
                            <bdi className="truncate text-[17px] font-semibold leading-snug">
                              {line.product.name}
                            </bdi>
                            {line.variant && (
                              <bdi className="shrink-0 rounded-full bg-background/80 px-2 py-0.5 text-[11px] font-normal text-muted-foreground">
                                {variantLabel(line.product, line.variant)}
                              </bdi>
                            )}
                          </div>
                          <MoneyValue
                            formatted={money(lineTotal(line))}
                            className="shrink-0 text-sm font-semibold tabular-nums text-foreground/85"
                          />
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={t("INCREASE")}
                              disabled={
                                line.maxQuantity !== null &&
                                line.quantity >= line.maxQuantity
                              }
                              onClick={() =>
                                setQuantity(line, line.quantity + 1)
                              }
                              className={STEP}
                            >
                              <Plus aria-hidden className="size-4" />
                            </button>
                            <span
                              aria-label={t("QUANTITY")}
                              className="min-w-7 text-center text-base font-semibold tabular-nums"
                            >
                              {line.quantity}
                            </span>
                            <button
                              type="button"
                              aria-label={t("DECREASE")}
                              disabled={line.quantity <= 1}
                              onClick={() =>
                                setQuantity(line, line.quantity - 1)
                              }
                              className={STEP}
                            >
                              <Minus aria-hidden className="size-4" />
                            </button>
                            <span className="ms-1 text-xs tabular-nums text-muted-foreground">
                              × <MoneyValue formatted={money(line.unitPrice)} />
                            </span>
                          </div>
                          <button
                            type="button"
                            aria-label={t("REMOVE")}
                            onClick={() => {
                              setRemoved(line)
                              setQuantity(line, 0)
                            }}
                            className="grid size-9 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive active:bg-muted"
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </button>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </main>

        <footer className="shrink-0 space-y-2.5 bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs">
          {removed && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 py-1 ps-3.5 pe-1.5"
            >
              <span className="min-w-0 truncate text-sm">
                {t("REMOVED", { name: removed.product.name })}
              </span>
              <button
                type="button"
                onClick={undo}
                className="h-9 shrink-0 rounded-full bg-background px-3.5 text-xs font-semibold text-foreground active:bg-muted/70"
              >
                {t("UNDO")}
              </button>
            </div>
          )}
          {(failed || total === null) && (
            <p role="alert" className="text-sm text-destructive">
              {total === null ? t("PRICE_UNAVAILABLE") : t("CHECKOUT_FAILED")}
            </p>
          )}
          <div className="flex h-14 w-full items-center gap-1.5 rounded-full bg-foreground p-1 text-background">
            <button
              type="button"
              disabled={empty || submitting || total === null}
              onClick={checkout}
              className="flex h-full min-w-0 flex-1 items-center justify-start rounded-full bg-transparent px-4 text-base font-semibold text-background transition-colors hover:bg-background/10 active:bg-background/15 disabled:opacity-40"
            >
              {submitting ? t("CHECKOUT_PENDING") : t("CHECKOUT")}
            </button>
            <button
              type="button"
              aria-label={t("PRODUCTS")}
              title={t("PRODUCTS")}
              onClick={() => {
                setQuery("")
                setProductsOpen(true)
              }}
              className="grid aspect-square h-full shrink-0 place-items-center rounded-full bg-background/10 text-background/80 transition-colors hover:bg-background/15 active:bg-background/20"
            >
              <LayoutGrid aria-hidden className="size-5" />
            </button>
          </div>
        </footer>

        <MobileModal
          open={productsOpen}
          onClose={() => setProductsOpen(false)}
          title={t("PRODUCTS")}
          variant="sheet"
        >
          <div className="shrink-0 p-3 pb-2">
            <MobileCategoryBar
              categories={catalog.categories}
              rootCategories={catalog.rootCategories}
              filter={filter}
              hasSearch={hasSearch}
              onClearAll={() => setQuery("")}
              onChange={changeFilter}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
            {grid(select)}
          </div>
          <div className="shrink-0 bg-muted/20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={() => setProductsOpen(false)}
              className="flex h-14 w-full items-center justify-between gap-3 rounded-full bg-foreground px-5 text-base font-semibold text-background"
            >
              <span>
                {t("VIEW_ORDER")} ({count})
              </span>
              <MoneyValue formatted={money(total)} className="tabular-nums" />
            </button>
          </div>
        </MobileModal>

        <MobileModal
          open={heldOpen && held.length > 0}
          onClose={() => setHeldOpen(false)}
          title={t("HELD_ORDERS")}
          variant="dialog"
        >
          <ul className="space-y-1 overflow-y-auto p-2">
            {held.map((order) => (
              <li
                key={order.id}
                className="flex items-center gap-2 rounded-2xl bg-muted/25 px-2"
              >
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setRemoved(null)
                    cartActions.resume(order.id)
                    setHeldOpen(false)
                  }}
                  className="flex min-h-14 flex-1 items-center justify-between gap-3 px-2 text-start text-base"
                >
                  <span>
                    {t("RESUME_ORDER", {
                      time: format.dateTime(new Date(order.createdAt), {
                        hour: "2-digit",
                        minute: "2-digit",
                      }),
                    })}
                  </span>
                  <MoneyValue
                    formatted={money(
                      orderTotal(
                        resolveLines(
                          order.entries,
                          catalog.products,
                          resolvePrice
                        )
                      )
                    )}
                    className="font-bold tabular-nums"
                  />
                </button>
                <button
                  type="button"
                  aria-label={t("DISCARD_HELD")}
                  onClick={() => cartActions.discard(order.id)}
                  className="grid size-10 shrink-0 place-items-center rounded-full text-muted-foreground active:bg-muted"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              </li>
            ))}
          </ul>
        </MobileModal>
      </div>

      <MobileVariantPicker
        product={pickerProduct}
        lines={lines}
        onClose={closePicker}
        onPick={pickVariant}
      />
      <MobileNotice notice={notice} />
    </>
  )
}
