"use client"

/** Phone and tablet layout: scan or search on top, the order below it. */
import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react"
import {
  Clock,
  LayoutGrid,
  Minus,
  Pause,
  Plus,
  ShoppingBag,
  Trash2,
} from "lucide-react"
import { useFormatter, useLocale } from "next-intl"

import {
  CategoryBar,
  ProductCard,
  SearchBar,
  type Filter,
} from "./catalog-parts"
import {
  cartActions,
  useCheckout,
  useMoney,
  usePosTranslations,
  usePricing,
  type HeldOrder,
} from "./hooks"
import { InlineScanner } from "./inline-scanner"
import {
  lineTotal,
  orderTotal,
  resolveLines,
  type CartLine,
  type Catalog,
  type Product,
} from "./logic"
import { useVariantLabel } from "./order-parts"
import { PosModal } from "./ui"

interface MobilePosProps {
  catalog: Catalog
  lines: CartLine[]
  held: HeldOrder[]
  /** Key of the line that was just added, to highlight it. */
  lastKey: string | null
  query: string
  onQueryChange: (query: string) => void
  onSubmitSearch: () => void
  searchRef: RefObject<HTMLInputElement | null>
  scannerOpen: boolean
  onToggleScanner: () => void
  onDetected: (code: string) => void
  filter: Filter
  onFilterChange: (filter: Filter) => void
  /** Products matching the current search or category. */
  visible: Product[]
  quantities: Map<string, number>
  onSelect: (product: Product) => void
}

const UNDO_MS = 5000

const STEP =
  "grid size-14 place-items-center rounded-2xl border-2 border-border active:bg-muted focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-25"

const TOOL =
  "inline-flex h-11 items-center gap-1.5 rounded-full border border-border/70 px-3 text-sm font-medium active:bg-muted disabled:opacity-30"

export function MobilePos({
  catalog,
  lines,
  held,
  lastKey,
  query,
  onQueryChange,
  onSubmitSearch,
  searchRef,
  scannerOpen,
  onToggleScanner,
  onDetected,
  filter,
  onFilterChange,
  visible,
  quantities,
  onSelect,
}: MobilePosProps) {
  const t = usePosTranslations()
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
  const searching = !scannerOpen && query.trim() !== ""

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

  const grid = (onPick: (product: Product) => void): ReactNode =>
    visible.length > 0 ? (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {visible.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            inCart={quantities.get(product.id) ?? 0}
            onSelect={onPick}
          />
        ))}
      </div>
    ) : (
      <p className="py-16 text-center text-lg text-muted-foreground">
        {catalog.productsFailed
          ? t("ERRORS.PRODUCTS")
          : query.trim()
            ? t("EMPTY.SEARCH")
            : t("EMPTY.CATALOG")}
      </p>
    )

  return (
    <div
      dir={dir}
      className="flex h-[100dvh] w-full flex-col overflow-hidden bg-background text-start text-foreground"
    >
      <h1 className="sr-only">{t("META_TITLE")}</h1>

      {/* The camera takes the place of the search bar. */}
      <header className="shrink-0 border-b border-border/70 p-3">
        {scannerOpen ? (
          <InlineScanner
            // Paused while the product list covers the screen.
            active={!productsOpen}
            large
            onStop={onToggleScanner}
            onDetected={onDetected}
          />
        ) : (
          <SearchBar
            large
            inputRef={searchRef}
            value={query}
            scannerOpen={false}
            onToggleScanner={onToggleScanner}
            onChange={onQueryChange}
            onSubmit={onSubmitSearch}
          />
        )}
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto">
        {catalog.productsFailed && (
          <p role="alert" className="p-3 text-base text-destructive">
            {t("ERRORS.PRODUCTS")}
          </p>
        )}
        {searching ? (
          <div className="p-3">
            {grid((product) => {
              onSelect(product)
              onQueryChange("")
            })}
          </div>
        ) : (
          <>
            <div className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-border/60 bg-background px-3 py-2">
              <h2 className="min-w-0 truncate text-base font-semibold">
                {t("ITEMS_COUNT", { count })}
              </h2>
              <div className="flex shrink-0 gap-2">
                {held.length > 0 && (
                  <button
                    type="button"
                    aria-label={t("HELD_ORDERS")}
                    onClick={() => setHeldOpen(true)}
                    className={TOOL}
                  >
                    <Clock aria-hidden className="size-4" />
                    {held.length}
                  </button>
                )}
                <button
                  type="button"
                  disabled={empty || submitting}
                  onClick={() => {
                    setRemoved(null)
                    cartActions.hold()
                  }}
                  className={TOOL}
                >
                  <Pause aria-hidden className="size-4" />
                  {t("HOLD")}
                </button>
                <button
                  type="button"
                  disabled={empty || submitting}
                  onBlur={() => setConfirmClear(false)}
                  onClick={() => {
                    if (!confirmClear) return setConfirmClear(true)
                    setConfirmClear(false)
                    setRemoved(null)
                    resetFailed()
                    cartActions.clear()
                  }}
                  className={`${TOOL} ${
                    confirmClear && !empty
                      ? "border-destructive text-destructive"
                      : ""
                  }`}
                >
                  {confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")}
                </button>
              </div>
            </div>

            {empty ? (
              <div className="grid justify-items-center gap-2 px-6 py-16 text-center">
                <ShoppingBag
                  aria-hidden
                  className="size-10 text-muted-foreground"
                />
                <p className="text-xl font-semibold">{t("CART_EMPTY")}</p>
                <p className="text-base text-muted-foreground">
                  {t("CART_EMPTY_HINT")}
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-border/60">
                {/* Newest first, so the last scan is where the eye is. */}
                {[...lines].reverse().map((line) => (
                  <li
                    key={line.key}
                    ref={line.key === lastKey ? lastLineRef : undefined}
                    className={`scroll-mt-16 space-y-2 px-3 py-3 ${
                      line.key === lastKey ? "bg-muted/60" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <bdi className="block text-lg font-semibold leading-6">
                          {line.product.name}
                        </bdi>
                        <span className="flex flex-wrap gap-x-2 text-base text-muted-foreground">
                          {line.variant && (
                            <>
                              <bdi>
                                {variantLabel(line.product, line.variant)}
                              </bdi>
                              <span aria-hidden>·</span>
                            </>
                          )}
                          <bdi className="tabular-nums">
                            {money(line.unitPrice)}
                          </bdi>
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label={t("REMOVE")}
                        onClick={() => {
                          setRemoved(line)
                          setQuantity(line, 0)
                        }}
                        className="grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground active:bg-muted"
                      >
                        <Trash2 aria-hidden className="size-5" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label={t("DECREASE")}
                          // Never removes the line; that is the bin's job.
                          disabled={line.quantity <= 1}
                          onClick={() => setQuantity(line, line.quantity - 1)}
                          className={STEP}
                        >
                          <Minus aria-hidden className="size-6" />
                        </button>
                        <span
                          aria-label={t("QUANTITY")}
                          className="min-w-12 text-center text-2xl font-bold tabular-nums"
                        >
                          {line.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={t("INCREASE")}
                          disabled={
                            line.maxQuantity !== null &&
                            line.quantity >= line.maxQuantity
                          }
                          onClick={() => setQuantity(line, line.quantity + 1)}
                          className={STEP}
                        >
                          <Plus aria-hidden className="size-6" />
                        </button>
                      </div>
                      <bdi className="text-2xl font-bold tabular-nums">
                        {money(lineTotal(line))}
                      </bdi>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>

      <footer className="shrink-0 space-y-3 border-t border-border/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {removed && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-2xl bg-muted py-1 ps-4 pe-1"
          >
            <span className="min-w-0 truncate text-base">
              {t("REMOVED", { name: removed.product.name })}
            </span>
            <button
              type="button"
              onClick={undo}
              className="h-11 shrink-0 rounded-xl px-4 text-base font-bold underline"
            >
              {t("UNDO")}
            </button>
          </div>
        )}
        {(failed || total === null) && (
          <p role="alert" className="text-base text-destructive">
            {total === null ? t("PRICE_UNAVAILABLE") : t("CHECKOUT_FAILED")}
          </p>
        )}
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-lg text-muted-foreground">{t("SUBTOTAL")}</span>
          <bdi className="text-3xl font-bold tabular-nums">{money(total)}</bdi>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => {
              onQueryChange("")
              setProductsOpen(true)
            }}
            className="inline-flex h-16 shrink-0 items-center gap-2 rounded-2xl border-2 border-foreground px-4 text-lg font-bold active:bg-muted"
          >
            <LayoutGrid aria-hidden className="size-6" />
            {t("PRODUCTS")}
          </button>
          <button
            type="button"
            disabled={empty || submitting || total === null}
            onClick={checkout}
            className="h-16 min-w-0 flex-1 rounded-2xl bg-foreground px-3 text-xl font-bold text-background disabled:opacity-40"
          >
            {submitting ? t("CHECKOUT_PENDING") : t("CHECKOUT")}
          </button>
        </div>
      </footer>

      <PosModal
        open={productsOpen}
        onClose={() => setProductsOpen(false)}
        title={t("PRODUCTS")}
        variant="sheet"
      >
        <div className="shrink-0 border-b border-border/70 p-3">
          <CategoryBar
            categories={catalog.categories}
            rootCategories={catalog.rootCategories}
            filter={filter}
            showInactive={false}
            onChange={onFilterChange}
          />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-3">
          {grid(onSelect)}
        </div>
        <div className="shrink-0 border-t border-border/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => setProductsOpen(false)}
            className="flex h-16 w-full items-center justify-between gap-3 rounded-2xl bg-foreground px-4 text-lg font-bold text-background"
          >
            <span>
              {t("VIEW_ORDER")} ({count})
            </span>
            <bdi className="tabular-nums">{money(total)}</bdi>
          </button>
        </div>
      </PosModal>

      <PosModal
        open={heldOpen && held.length > 0}
        onClose={() => setHeldOpen(false)}
        title={t("HELD_ORDERS")}
        variant="dialog"
      >
        <ul className="divide-y divide-border/60 overflow-y-auto">
          {held.map((order) => (
            <li key={order.id} className="flex items-center gap-2 px-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setRemoved(null)
                  cartActions.resume(order.id)
                  setHeldOpen(false)
                }}
                className="flex min-h-16 flex-1 items-center justify-between gap-3 px-2 text-start text-lg"
              >
                <span>
                  {t("RESUME_ORDER", {
                    time: format.dateTime(new Date(order.createdAt), {
                      hour: "2-digit",
                      minute: "2-digit",
                    }),
                  })}
                </span>
                <bdi className="font-bold tabular-nums">
                  {money(
                    orderTotal(
                      resolveLines(
                        order.entries,
                        catalog.products,
                        resolvePrice
                      )
                    )
                  )}
                </bdi>
              </button>
              <button
                type="button"
                aria-label={t("DISCARD_HELD")}
                onClick={() => cartActions.discard(order.id)}
                className="grid size-12 shrink-0 place-items-center rounded-full active:bg-muted"
              >
                <Trash2 aria-hidden className="size-5" />
              </button>
            </li>
          ))}
        </ul>
      </PosModal>
    </div>
  )
}
