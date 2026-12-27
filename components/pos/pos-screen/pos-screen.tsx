"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useLocale } from "next-intl"

import type {
  GetAllProductsResult,
  GetCategoriesResult,
} from "@/lib/actions/pos/types"

import { unlockBeep } from "./beep"
import {
  CategoryBar,
  ProductCard,
  SearchBar,
  type Filter,
} from "./catalog-parts"
import {
  cartActions,
  useCartStore,
  useMoney,
  usePosTranslations,
  usePricing,
} from "./hooks"
import { InlineScanner } from "./inline-scanner"
import {
  barcodeKey,
  buildCatalog,
  findByBarcode,
  lineKey,
  matchesProduct,
  maxQuantity,
  normalizeText,
  orderTotal,
  resolveLines,
  type Product,
  type Variant,
} from "./logic"
import { CartPanel, useVariantLabel, VariantPicker } from "./order-parts"
import { PosModal, ProductImage } from "./ui"

interface POSScreenProps {
  categoriesResult: GetCategoriesResult
  productsResult: GetAllProductsResult
}

interface Notice {
  text: string
  error: boolean
}

const GRID =
  "grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6"

export default function POSScreen({
  categoriesResult,
  productsResult,
}: POSScreenProps) {
  const t = usePosTranslations()
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const variantLabel = useVariantLabel()
  const money = useMoney()
  const resolvePrice = usePricing()

  const catalog = useMemo(
    () => buildCatalog(categoriesResult, productsResult),
    [categoriesResult, productsResult]
  )
  const { entries, held } = useCartStore()
  // Not memoised: prices must follow the exchange rate as soon as it changes.
  const lines = resolveLines(entries, catalog.products, resolvePrice)

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>({ tab: "all" })
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [scannerOpen, setScannerOpen] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const noticeTimer = useRef<number | undefined>(undefined)

  const needle = normalizeText(query)

  const visible = useMemo(() => {
    let allowed: Set<string> | null = null
    if (filter.tab === "category") {
      const id = filter.childId ?? filter.rootId
      const category = catalog.categories.find((c) => c.id === id)
      allowed = new Set(category?.categoryIds ?? [id])
    }
    // A search looks through the whole catalog, not only the open category.
    return catalog.products.filter((product) =>
      needle
        ? matchesProduct(product, needle)
        : allowed === null || allowed.has(product.categoryId ?? "")
    )
  }, [catalog, filter, needle])

  const inactive = catalog.inactive.filter(
    (p) =>
      !needle ||
      normalizeText(p.name).includes(needle) ||
      normalizeText(p.barcode).includes(needle)
  )

  const quantities = new Map<string, number>()
  for (const line of lines) {
    quantities.set(
      line.productId,
      (quantities.get(line.productId) ?? 0) + line.quantity
    )
  }
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0)

  const announce = useCallback((text: string, error = false) => {
    window.clearTimeout(noticeTimer.current)
    setNotice({ text, error })
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2500)
  }, [])

  const add = useCallback(
    (product: Product, variant: Variant | null) => {
      const current =
        lines.find((l) => l.key === lineKey(product.id, variant?.id ?? null))
          ?.quantity ?? 0
      const limit = maxQuantity(product, variant)
      const name = variant
        ? `${product.name} (${variantLabel(product, variant)})`
        : product.name

      if (resolvePrice(variant ?? product).price === null) {
        announce(t("PRICE_UNAVAILABLE"), true)
        return
      }
      if (limit !== null && current >= limit) {
        announce(t("NOTICE.NO_STOCK", { name }), true)
        return
      }
      cartActions.setQuantity(product.id, variant?.id ?? null, current + 1)
      announce(t("NOTICE.ADDED", { name }))
    },
    [announce, lines, resolvePrice, t, variantLabel]
  )

  const select = useCallback(
    (product: Product) => {
      if (product.variants.length > 0) setPickerProduct(product)
      else add(product, null)
    },
    [add]
  )

  /** Enter / scanner: only an exact barcode adds something. */
  const submitSearch = useCallback(() => {
    if (!needle) return
    const match = findByBarcode(catalog.products, needle)
    if (match) {
      if (match.variant) add(match.product, match.variant)
      else select(match.product)
      setQuery("")
      return
    }
    const isInactive = catalog.inactive.some(
      (p) => barcodeKey(p.barcode) === barcodeKey(needle)
    )
    announce(t(isInactive ? "NOTICE.INACTIVE" : "NOTICE.NOT_FOUND"), true)
    searchRef.current?.select()
  }, [add, announce, catalog.inactive, catalog.products, needle, select, t])

  const handleScannedCode = useCallback(
    (code: string) => {
      const normalized = normalizeText(code)
      if (!normalized) return
      const match = findByBarcode(catalog.products, normalized)
      if (match) {
        if (match.variant) add(match.product, match.variant)
        else select(match.product)
        setQuery("")
        return
      }
      const isInactive = catalog.inactive.some(
        (p) => barcodeKey(p.barcode) === barcodeKey(normalized)
      )
      setQuery(code)
      announce(t(isInactive ? "NOTICE.INACTIVE" : "NOTICE.NOT_FOUND"), true)
    },
    [add, announce, catalog.inactive, catalog.products, select, t]
  )

  // Send scanner keystrokes to the search box when nothing else is editable.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (!/^[0-9a-zA-Z٠-٩۰-۹]$/.test(event.key)) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, [role=dialog]")
      ) {
        return
      }
      searchRef.current?.focus()
      searchRef.current?.select()
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  useEffect(() => () => window.clearTimeout(noticeTimer.current), [])

  // Close the mobile receipt when the desktop layout takes over.
  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 1024px)")
    const onChange = () => desktop.matches && setCartOpen(false)
    desktop.addEventListener("change", onChange)
    return () => desktop.removeEventListener("change", onChange)
  }, [])

  const showingInactive = filter.tab === "inactive" && !needle
  const cartPanel = (
    <CartPanel lines={lines} held={held} products={catalog.products} />
  )

  const emptyState = (title: string, hint: string) => (
    <div className="grid place-items-center gap-1 px-6 py-20 text-center">
      <p className="font-medium">{title}</p>
      <p className="text-sm text-muted-foreground">{hint}</p>
    </div>
  )

  return (
    <div
      dir={dir}
      className="grid h-[100dvh] w-full grid-cols-1 grid-rows-[minmax(0,1fr)_auto] overflow-hidden bg-background text-start text-foreground lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[minmax(0,1fr)_26rem]"
    >
      <main className="flex min-h-0 min-w-0 flex-col">
        <h1 className="sr-only">{t("META_TITLE")}</h1>
        <div className="shrink-0 space-y-3 border-b border-border/70 p-3 lg:p-4">
          <SearchBar
            inputRef={searchRef}
            value={query}
            scannerOpen={scannerOpen}
            onToggleScanner={() => {
              unlockBeep()
              setScannerOpen((prev) => !prev)
            }}
            onChange={setQuery}
            onSubmit={submitSearch}
          />
          <InlineScanner
            active={scannerOpen}
            onStop={() => setScannerOpen(false)}
            onDetected={handleScannedCode}
          />
          {catalog.categoriesFailed && (
            <p role="alert" className="text-sm text-destructive">
              {t("ERRORS.CATEGORIES")}
            </p>
          )}
          <CategoryBar
            categories={catalog.categories}
            rootCategories={catalog.rootCategories}
            filter={filter}
            showInactive={catalog.inactive.length > 0}
            onChange={(next) => {
              setFilter(next)
              setQuery("")
            }}
          />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-3 lg:p-4">
          {catalog.productsFailed ? (
            <div role="alert">
              {emptyState(t("ERRORS.PRODUCTS"), t("ERRORS.PRODUCTS_HINT"))}
            </div>
          ) : showingInactive ? (
            <ul className="divide-y divide-border/60 rounded-2xl border border-border/70">
              {inactive.map((product) => (
                <li key={product.id} className="flex items-center gap-3 p-3">
                  <span className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-white">
                    <ProductImage src={product.imageUrl} sizes="48px" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <bdi className="block truncate text-sm">{product.name}</bdi>
                    <span
                      dir="ltr"
                      className="block text-xs tabular-nums text-muted-foreground"
                    >
                      {product.barcode}
                    </span>
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {t("INACTIVE")}
                  </span>
                </li>
              ))}
            </ul>
          ) : visible.length > 0 ? (
            <div className={GRID}>
              {visible.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  inCart={quantities.get(product.id) ?? 0}
                  onSelect={select}
                />
              ))}
            </div>
          ) : needle ? (
            emptyState(t("EMPTY.SEARCH"), t("EMPTY.SEARCH_HINT"))
          ) : filter.tab === "category" ? (
            emptyState(t("EMPTY.CATEGORY"), t("EMPTY.CATEGORY_HINT"))
          ) : (
            emptyState(t("EMPTY.CATALOG"), t("EMPTY.CATALOG_HINT"))
          )}
        </div>
      </main>

      <aside
        aria-label={t("CURRENT_ORDER")}
        className="hidden min-h-0 flex-col border-s border-border/70 lg:flex"
      >
        <h2 className="border-b border-border/70 px-4 py-4 text-base font-semibold">
          {t("CURRENT_ORDER")}
        </h2>
        {cartPanel}
      </aside>

      <div className="border-t border-border/70 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
        <button
          type="button"
          onClick={() => setCartOpen(true)}
          className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl bg-foreground px-4 py-2 text-background"
        >
          <span className="text-start">
            <span className="block font-semibold">{t("VIEW_ORDER")}</span>
            <span className="block text-xs opacity-70">
              {t("ITEMS_COUNT", { count: itemCount })}
            </span>
          </span>
          <bdi className="font-semibold tabular-nums">
            {money(orderTotal(lines))}
          </bdi>
        </button>
      </div>

      <PosModal
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        title={t("CURRENT_ORDER")}
        variant="sheet"
      >
        {cartPanel}
      </PosModal>

      <VariantPicker
        product={pickerProduct}
        lines={lines}
        onClose={() => setPickerProduct(null)}
        onPick={(product, variant) => {
          add(product, variant)
          setPickerProduct(null)
        }}
      />

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center px-4 lg:bottom-6 lg:top-auto"
      >
        {notice && (
          <p
            className={`rounded-full border bg-background px-4 py-2 text-sm ${
              notice.error
                ? "border-destructive text-destructive"
                : "border-border/70"
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>
    </div>
  )
}