"use client"

/** The product browsing side: search, categories and product cards. */
import type { RefObject } from "react"
import { ChevronDown, PlusIcon, ScanBarcodeIcon, X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Input } from "@/components/ui/input"

import { useMoney, usePricing } from "./hooks"
import type { Category, Product } from "./logic"
import { Pill, ProductImage } from "./ui"

/* ───── Search bar ───── */

interface SearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  scannerOpen: boolean
  onToggleScanner: () => void
  onChange: (value: string) => void
  onSubmit: () => void
  /** Touch-sized variant for the mobile screen. */
  large?: boolean
}

export function SearchBar({
  inputRef,
  value,
  scannerOpen,
  onToggleScanner,
  onChange,
  onSubmit,
  large = false,
}: SearchBarProps) {
  const t = useTranslations("POS")

  return (
    <form
      role="search"
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="relative min-w-0 flex-1">
        <button
          type="button"
          aria-pressed={scannerOpen}
          aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
          onClick={onToggleScanner}
          className={`absolute inset-s-1.5 top-1/2 z-10 grid -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors ${
            large ? "size-11" : "size-8"
          } ${
            scannerOpen
              ? "bg-foreground text-background"
              : "bg-foreground/90 text-background hover:bg-foreground"
          }`}
        >
          <ScanBarcodeIcon aria-hidden className="size-4" />
        </button>

        <Input
          ref={inputRef}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={value}
          aria-label={t("SEARCH_LABEL")}
          placeholder={t("SEARCH_PLACEHOLDER")}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onChange("")
          }}
          className={`rounded-3xl text-center border-transparent bg-input/50 shadow-none transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 ${
            large
              ? "h-14 ps-14 pe-11 text-base md:text-base"
              : "h-11 ps-11 pe-10 text-sm"
          }`}
        />

        {value && (
          <button
            type="button"
            aria-label={t("CLEAR_SEARCH")}
            onClick={() => {
              onChange("")
              inputRef.current?.focus()
            }}
            className="absolute inset-e-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}

        <button
          type="button"
          aria-pressed={scannerOpen}
          aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
          onClick={onToggleScanner}
          className={`absolute inset-e-1.5 top-1/2 z-10 grid -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors ${
            large ? "size-11" : "size-8"
          } ${
            scannerOpen
              ? "bg-foreground text-background"
              : "bg-foreground/90 text-background hover:bg-foreground"
          }`}
        >
          <PlusIcon aria-hidden className="size-4" />
        </button>
      </div>
    </form>
  )
}

/* ───── Category bar ───── */

export type Filter =
  | { tab: "all" }
  | { tab: "category"; rootId: string; childId: string | null }
  | { tab: "inactive" }

interface CategoryBarProps {
  categories: Category[]
  rootCategories: Category[]
  filter: Filter
  showInactive: boolean
  hasSearch?: boolean
  onClearAll?: () => void
  onChange: (filter: Filter) => void
}

const ROW =
  "flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"

export function CategoryBar({
  categories,
  rootCategories,
  filter,
  showInactive,
  hasSearch = false,
  onClearAll,
  onChange,
}: CategoryBarProps) {
  const t = useTranslations("POS")
  const arabic = useLocale().startsWith("ar")
  const label = (c: Category) => (arabic ? c.nameAr : c.nameEn)

  const rootId = filter.tab === "category" ? filter.rootId : null
  const children = categories.filter(
    (c) => rootId !== null && c.parentId === rootId
  )
  const selectRoot = (id: string) =>
    onChange({ tab: "category", rootId: id, childId: null })

  const selectAll = () => {
    onClearAll?.()
    onChange({ tab: "all" })
  }

  return (
    <nav aria-label={t("CATEGORIES")} className="space-y-2">
      {/* Mobile: one native picker, reachable with a thumb. */}
      <div className="flex gap-2 lg:hidden">
        <div className="relative min-w-0 flex-1">
          <select
            aria-label={t("CATEGORIES")}
            value={filter.tab === "inactive" ? "inactive" : (rootId ?? "all")}
            onChange={(event) => {
              const value = event.target.value
              if (value === "all" || value === "inactive") {
                onChange({ tab: value })
              } else selectRoot(value)
            }}
            className="h-11 w-full appearance-none rounded-xl border border-border/70 bg-background ps-3 pe-9 text-sm"
          >
            <option value="all">{t("ALL_PRODUCTS")}</option>
            {rootCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {label(c)}
              </option>
            ))}
            {showInactive && <option value="inactive">{t("INACTIVE")}</option>}
          </select>
          <ChevronDown
            aria-hidden
            className="pointer-events-none absolute inset-e-3 top-3.5 size-4 text-muted-foreground"
          />
        </div>
        {(hasSearch || filter.tab !== "all") && (
          <button
            type="button"
            onClick={selectAll}
            className="h-11 shrink-0 rounded-full border border-border/70 bg-background px-4 text-xs font-medium text-foreground transition-colors active:bg-muted"
          >
            {t("ALL_PRODUCTS")}
          </button>
        )}
      </div>

      <div className="flex scrollbar-thin gap-2 overflow-x-auto pb-1 max-lg:hidden">
        <Pill active={filter.tab === "all" && !hasSearch} onClick={selectAll}>
          {t("ALL_PRODUCTS")}
        </Pill>
        {rootCategories.map((c) => (
          <Pill
            key={c.id}
            active={rootId === c.id}
            onClick={() => selectRoot(c.id)}
          >
            {label(c)}
          </Pill>
        ))}
        {showInactive && (
          <Pill
            active={filter.tab === "inactive"}
            onClick={() => onChange({ tab: "inactive" })}
          >
            {t("INACTIVE")}
          </Pill>
        )}
      </div>

      {filter.tab === "category" && children.length > 0 && (
        <div className={ROW}>
          <Pill
            active={filter.childId === null}
            onClick={() => selectRoot(filter.rootId)}
          >
            {t("ALL_IN_CATEGORY")}
          </Pill>
          {children.map((c) => (
            <Pill
              key={c.id}
              active={filter.childId === c.id}
              onClick={() => onChange({ ...filter, childId: c.id })}
            >
              {label(c)}
            </Pill>
          ))}
        </div>
      )}
    </nav>
  )
}

/* ───── Product card ───── */

const LOW_STOCK = 5

interface ProductCardProps {
  product: Product
  inCart: number
  onSelect: (product: Product) => void
}

export function ProductCard({ product, inCart, onSelect }: ProductCardProps) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()

  const options = product.variants.length
  const sources = options > 0 ? product.variants : [product]
  const prices = sources.map(resolvePrice)
  const cheapest = prices.reduce((a, b) =>
    (b.price ?? Infinity) < (a.price ?? Infinity) ? b : a
  )
  const varies = prices.some((p) => p.price !== cheapest.price)
  const unpriced = prices.every((p) => p.price === null)
  const tracked = sources.some((s) => s.tracked)
  const soldOut = sources.every((s) => s.tracked && s.stock <= 0)
  const stock = sources.reduce((sum, s) => sum + (s.tracked ? s.stock : 0), 0)
  const allTracked = sources.every((s) => s.tracked)

  const stockLabel = soldOut
    ? t("STOCK.OUT")
    : !tracked || !allTracked
      ? t("STOCK.AVAILABLE")
      : stock <= LOW_STOCK
        ? t("STOCK.LOW", { count: stock })
        : t("STOCK.IN", { count: stock })

  const price = money(cheapest.price)

  return (
    <button
      type="button"
      disabled={soldOut || unpriced}
      onClick={() => onSelect(product)}
      className="group relative flex min-w-0 flex-col rounded-2xl border border-border/70 bg-card p-2 text-start transition-colors hover:border-foreground/30 focus-visible:ring-2 focus-visible:ring-ring active:bg-muted/50 disabled:pointer-events-none disabled:opacity-40"
    >
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-white">
        <ProductImage
          src={product.imageUrl}
          sizes="(min-width: 1280px) 16vw, (min-width: 640px) 25vw, 50vw"
        />
      </span>
      {cheapest.discount !== null && (
        <span className="absolute inset-s-3 top-3 rounded-full bg-destructive px-2 py-0.5 text-xs font-semibold text-white">
          {t("DISCOUNT", { value: cheapest.discount })}
        </span>
      )}
      {inCart > 0 && (
        <span className="absolute inset-e-3 top-3 grid h-6 min-w-6 place-items-center rounded-full bg-foreground px-1.5 text-xs font-medium text-background tabular-nums">
          {inCart}
        </span>
      )}
      <span className="mt-2 line-clamp-2 min-h-10 px-1 text-sm leading-5">
        <bdi>{product.name}</bdi>
      </span>
      <span className="mt-1 flex flex-wrap items-baseline gap-x-2 px-1">
        <bdi className="text-base font-semibold tabular-nums">
          {varies ? t("FROM_PRICE", { price }) : price}
        </bdi>
        {cheapest.compareAt !== null && (
          <del className="text-xs text-muted-foreground tabular-nums">
            <span className="sr-only">{t("OLD_PRICE")}: </span>
            <bdi>{money(cheapest.compareAt)}</bdi>
          </del>
        )}
      </span>
      <span className="mt-1 flex flex-wrap items-center justify-between gap-1 px-1 pb-1 text-xs text-muted-foreground">
        <span
          className={
            soldOut || (allTracked && stock <= LOW_STOCK)
              ? "text-destructive"
              : undefined
          }
        >
          {stockLabel}
        </span>
        {options > 0 && (
          <span className="rounded-full border border-border/70 px-2">
            {t("OPTIONS_COUNT", { count: options })}
          </span>
        )}
      </span>
    </button>
  )
}
