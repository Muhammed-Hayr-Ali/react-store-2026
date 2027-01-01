"use client"

/** All POS state and behaviour, with no markup. Both layouts receive its result. */
import { useEffect, useMemo, useRef, useState } from "react"
import { useTranslations } from "next-intl"

import type {
  GetAllProductsResult,
  GetCategoriesResult,
} from "@/lib/actions/pos/types"

import { playAddVibrate, playErrorBeep, unlockBeep } from "./beep"
import { cartActions, useCartStore, usePricing } from "./hooks"
import {
  barcodeKey,
  buildCatalog,
  findByBarcode,
  lineKey,
  matchesProduct,
  maxQuantity,
  normalizeText,
  resolveLines,
  type Filter,
  type Product,
  type Variant,
} from "./logic"
import { useVariantLabel } from "./use-variant-label"

export interface POSScreenProps {
  categoriesResult: GetCategoriesResult
  productsResult: GetAllProductsResult
}

interface Notice {
  text: string
  error: boolean
}

export function usePosController({
  categoriesResult,
  productsResult,
}: POSScreenProps) {
  const t = useTranslations("POS")
  const variantLabel = useVariantLabel()
  const resolvePrice = usePricing()

  const [productOverrides, setProductOverrides] = useState<Product[]>([])

  const catalog = useMemo(() => {
    const base = buildCatalog(categoriesResult, productsResult)
    if (productOverrides.length === 0) return base

    const byId = new Map(base.products.map((p) => [p.id, p]))
    const merged: Product[] = []

    for (const item of productOverrides) {
      if (!byId.has(item.id)) {
        merged.push(item)
        byId.set(item.id, item)
      }
    }
    for (const item of base.products) {
      merged.push(item)
    }

    const overrideIds = new Set(productOverrides.map((p) => p.id))
    const inactive = base.inactive.filter((p) => !overrideIds.has(p.id))

    return { ...base, products: merged, inactive }
  }, [categoriesResult, productsResult, productOverrides])

  const { entries, held } = useCartStore()
  const lines = resolveLines(entries, catalog.products, resolvePrice)

  const [query, setQuery] = useState("")
  const [filter, setFilter] = useState<Filter>({ tab: "all" })
  const [pickerProduct, setPickerProduct] = useState<Product | null>(null)
  const [lastKey, setLastKey] = useState<string | null>(null)
  const [scannerOpen, setScannerOpen] = useState(true)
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
    return catalog.products.filter((product) =>
      needle
        ? matchesProduct(product, needle)
        : allowed === null || allowed.has(product.category_id ?? "")
    )
  }, [catalog, filter, needle])

  const inactive = catalog.inactive.filter(
    (p) =>
      !needle ||
      normalizeText(p.name ?? "").includes(needle) ||
      normalizeText(p.barcode ?? "").includes(needle)
  )

  const quantities = new Map<string, number>()
  for (const line of lines) {
    quantities.set(
      line.productId,
      (quantities.get(line.productId) ?? 0) + line.quantity
    )
  }

  const announce = (text: string, error = false) => {
    window.clearTimeout(noticeTimer.current)
    setNotice({ text, error })
    noticeTimer.current = window.setTimeout(() => setNotice(null), 2500)
  }

  const prependProduct = (product: Product) => {
    setProductOverrides((prev) => [
      product,
      ...prev.filter((p) => p.id !== product.id),
    ])
  }

  const add = (product: Product, variant: Variant | null) => {
    const limit = maxQuantity(product, variant)
    const name = variant
      ? `${product.name} (${variantLabel(product, variant)})`
      : product.name
    const source = variant ?? product

    if (
      resolvePrice({
        price: source.price,
        compareAtPrice: source.compare_at_price,
        currency: source.pricing_currency ?? "SYP",
      }).price === null
    ) {
      playErrorBeep()
      announce(t("PRICE_UNAVAILABLE"), true)
      return
    }

    const result = cartActions.increment(
      product.id,
      variant?.id ?? null,
      limit
    )
    if (!result.added) {
      playErrorBeep()
      announce(t("NOTICE.NO_STOCK", { name }), true)
      return
    }

    playAddVibrate()
    setLastKey(lineKey(product.id, variant?.id ?? null))
    announce(t("NOTICE.ADDED", { name }))
  }

  const select = (product: Product) => {
    if (product.product_variants.length > 0) setPickerProduct(product)
    else add(product, null)
  }

  const submitSearch = () => {
    if (!needle) return
    const match = findByBarcode(catalog.products, needle)
    if (match) {
      if (match.variant) add(match.product, match.variant)
      else select(match.product)
      setQuery("")
      return
    }
    const isInactive = catalog.inactive.some(
      (p) => barcodeKey(p.barcode ?? "") === barcodeKey(needle)
    )
    playErrorBeep()
    announce(t(isInactive ? "NOTICE.INACTIVE" : "NOTICE.NOT_FOUND"), true)
    searchRef.current?.select()
  }

  const handleScannedCode = (code: string) => {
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
      (p) => barcodeKey(p.barcode ?? "") === barcodeKey(normalized)
    )
    setQuery(code)
    playErrorBeep()
    announce(t(isInactive ? "NOTICE.INACTIVE" : "NOTICE.NOT_FOUND"), true)
  }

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

  const toggleScanner = () => {
    unlockBeep()
    setScannerOpen((prev) => !prev)
  }

  const closeScanner = () => setScannerOpen(false)

  const changeFilter = (next: Filter) => {
    setFilter(next)
    setQuery("")
  }

  const closePicker = () => setPickerProduct(null)

  const pickVariant = (product: Product, variant: Variant) => {
    add(product, variant)
    setPickerProduct(null)
  }

  return {
    catalog,
    lines,
    held,
    lastKey,
    notice,
    query,
    setQuery,
    needle,
    searchRef,
    submitSearch,
    scannerOpen,
    toggleScanner,
    closeScanner,
    handleScannedCode,
    filter,
    changeFilter,
    visible,
    inactive,
    quantities,
    select,
    prependProduct,
    pickerProduct,
    closePicker,
    pickVariant,
  }
}

export type PosController = ReturnType<typeof usePosController>