"use client"

import { useEffect, useMemo, useState, useTransition, type FormEvent } from "react"
import {
  Check,
  ChevronDown,
  CornerDownLeft,
  CornerDownRight,
  Search,
  X,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getBrands } from "@/lib/actions/brands/queries/get-brands"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { createProduct } from "@/lib/actions/products/mutations/create"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { cn } from "@/lib/utils"
import type { Category } from "../shared/logic"

type BrandOption = Pick<BrandRecord, "id" | "name" | "name_ar">

interface PickerOption {
  id: string
  label: string
  keywords: string
  depth?: number
  parentLabel?: string
}

interface InlineSearchablePickerProps {
  id: string
  dir: "rtl" | "ltr"
  value: string
  placeholder: string
  searchPlaceholder: string
  emptyText: string
  disabled?: boolean
  options: PickerOption[]
  onChange: (id: string) => void
}

function InlineSearchablePicker({
  id,
  dir,
  value,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  options,
  onChange,
}: InlineSearchablePickerProps) {
  const [expanded, setExpanded] = useState(false)
  const [search, setSearch] = useState("")

  const selected = options.find((o) => o.id === value)
  const BranchIcon = dir === "rtl" ? CornerDownLeft : CornerDownRight

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) =>
      `${o.label} ${o.parentLabel ?? ""} ${o.keywords}`.toLowerCase().includes(q)
    )
  }, [options, search])

  return (
    <div className="space-y-1.5">
      <Button
        id={id}
        type="button"
        variant="outline"
        role="combobox"
        aria-expanded={expanded}
        disabled={disabled}
        onClick={() => setExpanded((prev) => !prev)}
        className="h-11 w-full justify-between rounded-xl px-3 text-start font-normal"
      >
        <span className={cn("truncate", !selected && "text-muted-foreground")}>
          {selected
            ? selected.parentLabel
              ? `${selected.parentLabel} / ${selected.label}`
              : selected.label
            : placeholder}
        </span>
        <ChevronDown
          className={cn(
            "ms-2 size-4 shrink-0 opacity-60 transition-transform",
            expanded && "rotate-180"
          )}
        />
      </Button>

      {expanded && (
        <div
          dir={dir}
          className="rounded-xl border bg-background p-2 shadow-xs"
        >
          <div className="relative mb-2">
            <Search
              aria-hidden
              className="pointer-events-none absolute inset-s-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={searchPlaceholder}
              className="h-9 pe-8 ps-8 text-sm"
              autoFocus
            />
            {search && (
              <button
                type="button"
                aria-label="Clear"
                onClick={() => setSearch("")}
                className="absolute inset-e-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>

          <div className="max-h-48 space-y-0.5 overflow-y-auto overscroll-contain">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                {emptyText}
              </p>
            ) : (
              filtered.map((option) => {
                const isSelected = option.id === value
                const depth = Math.max(0, option.depth ?? 0)
                return (
                  <button
                    key={option.id}
                    type="button"
                    onClick={() => {
                      onChange(option.id)
                      setSearch("")
                      setExpanded(false)
                    }}
                    style={{
                      paddingInlineStart: `${depth * 18 + 10}px`,
                    }}
                    className={cn(
                      "flex w-full items-center justify-between rounded-lg py-2 pe-2.5 text-start text-sm transition-colors",
                      depth === 0 ? "font-medium" : "text-muted-foreground",
                      isSelected
                        ? "bg-accent font-medium text-accent-foreground"
                        : "hover:bg-muted/60"
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      {depth > 0 && (
                        <BranchIcon
                          aria-hidden
                          className="size-3.5 shrink-0 opacity-70"
                        />
                      )}
                      <span className="truncate">{option.label}</span>
                    </span>
                    <Check
                      className={cn(
                        "ms-2 size-4 shrink-0",
                        isSelected ? "opacity-100" : "opacity-0"
                      )}
                    />
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const CURRENCY_OPTIONS: { value: PricingCurrency; label: string }[] = [
  { value: "SYP", label: "SYP" },
  { value: "USD", label: "USD" },
]

function CurrencyPicker({
  id,
  dir,
  value,
  onChange,
}: {
  id: string
  dir: "rtl" | "ltr"
  value: PricingCurrency
  onChange: (currency: PricingCurrency) => void
}) {
  const [expanded, setExpanded] = useState(false)

  return (
    <div className="space-y-1.5">
      <Button
        id={id}
        type="button"
        variant="outline"
        role="combobox"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="h-11 w-full justify-between rounded-xl px-3 font-normal"
      >
        <span>{value}</span>
        <ChevronDown
          className={cn(
            "ms-2 size-4 shrink-0 opacity-60 transition-transform",
            expanded && "rotate-180"
          )}
        />
      </Button>

      {expanded && (
        <div
          dir={dir}
          className="space-y-0.5 rounded-xl border bg-background p-1.5 shadow-xs"
        >
          {CURRENCY_OPTIONS.map((option) => {
            const isSelected = option.value === value
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value)
                  setExpanded(false)
                }}
                className={cn(
                  "flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-sm transition-colors",
                  isSelected
                    ? "bg-accent font-medium text-accent-foreground"
                    : "hover:bg-muted/60"
                )}
              >
                <span>{option.label}</span>
                <Check
                  className={cn(
                    "size-4 shrink-0",
                    isSelected ? "opacity-100" : "opacity-0"
                  )}
                />
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function buildCategoryTreeOptions(
  categories: Category[],
  isRtl: boolean
): PickerOption[] {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const childrenByParent = new Map<string | null, Category[]>()

  for (const category of categories) {
    const parentKey =
      category.parent_id && byId.has(category.parent_id)
        ? category.parent_id
        : null
    const list = childrenByParent.get(parentKey) ?? []
    list.push(category)
    childrenByParent.set(parentKey, list)
  }

  const ordered: PickerOption[] = []
  const visited = new Set<string>()

  const visit = (category: Category, depth: number, parentLabel?: string) => {
    if (visited.has(category.id)) return
    visited.add(category.id)

    const label = isRtl ? category.name_ar || category.name : category.name
    ordered.push({
      id: category.id,
      label,
      keywords: `${category.name} ${category.name_ar ?? ""}`,
      depth,
      parentLabel,
    })

    const children = childrenByParent.get(category.id) ?? []
    for (const child of children) {
      visit(child, depth + 1, label)
    }
  }

  for (const root of childrenByParent.get(null) ?? []) {
    visit(root, 0)
  }

  for (const category of categories) {
    if (!visited.has(category.id)) {
      visit(category, 0)
    }
  }

  return ordered
}

interface QuickAddProductSheetProps {
  open: boolean
  barcode: string
  categories: Category[]
  brands?: BrandOption[]
  onClose: () => void
  onCreated?: (barcode: string) => void
}

function toSlug(name: string, barcode: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
  if (base) return `${base}-${barcode.slice(-6)}`
  return `product-${barcode || Date.now().toString(36)}`
}

export function QuickAddProductSheet({
  open,
  barcode,
  categories,
  brands,
  onClose,
  onCreated,
}: QuickAddProductSheetProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const [pending, startTransition] = useTransition()

  const hasExternalBrands = Boolean(brands && brands.length > 0)
  const [fetchedBrands, setFetchedBrands] = useState<BrandOption[]>([])
  const [loadingBrands, setLoadingBrands] = useState(false)

  const [name, setName] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [brandId, setBrandId] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState<PricingCurrency>("SYP")
  const [unitsPerPack, setUnitsPerPack] = useState("1")
  const [packCost, setPackCost] = useState("")
  const [error, setError] = useState<string | null>(null)

  const brandOptions = useMemo(
    () => (hasExternalBrands ? (brands ?? []) : fetchedBrands),
    [hasExternalBrands, brands, fetchedBrands]
  )

  const categoryPickerOptions = useMemo<PickerOption[]>(
    () => buildCategoryTreeOptions(categories, dir === "rtl"),
    [categories, dir]
  )

  const brandPickerOptions = useMemo<PickerOption[]>(
    () =>
      brandOptions.map((b) => ({
        id: b.id,
        label: dir === "rtl" ? b.name_ar || b.name : b.name,
        keywords: `${b.name} ${b.name_ar ?? ""}`,
      })),
    [brandOptions, dir]
  )

  const parsedUnits = Math.max(1, Number.parseInt(unitsPerPack || "1", 10) || 1)
  const parsedPackCost = Number.parseFloat(packCost)
  const estimatedUnitCost =
    packCost.trim() !== "" &&
    Number.isFinite(parsedPackCost) &&
    parsedPackCost >= 0
      ? Math.round(parsedPackCost / parsedUnits)
      : null

  useEffect(() => {
    if (!open || hasExternalBrands || fetchedBrands.length > 0) return

    let cancelled = false
    const timer = window.setTimeout(() => {
      if (cancelled) return
      setLoadingBrands(true)
      void getBrands({ includeInactive: false })
        .then((res) => {
          if (cancelled) return
          if (res.success) {
            setFetchedBrands(res.data)
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingBrands(false)
        })
    }, 0)

    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [open, hasExternalBrands, fetchedBrands.length])

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError(t("QUICK_ADD.ERRORS.NAME_REQUIRED"))
      return
    }
    if (!categoryId) {
      setError(t("QUICK_ADD.ERRORS.CATEGORY_REQUIRED"))
      return
    }
    if (!brandId) {
      setError(t("QUICK_ADD.ERRORS.BRAND_REQUIRED"))
      return
    }

    startTransition(async () => {
      const result = await createProduct({
        name: trimmedName,
        slug: toSlug(trimmedName, barcode),
        category_id: categoryId,
        brand_id: brandId,
        default_image_url: "/images/placeholder-product.png",
        barcode: barcode.trim() || null,
        sku: null,
        pricing_currency: currency,
        price: price.trim() || "0",
        compare_at_price: null,
        pack_cost: packCost.trim() === "" ? null : packCost.trim(),
        units_per_pack: parsedUnits,
        stock_quantity: "0",
        low_stock_threshold: "0",
        track_inventory: false,
        expiration_date: null,
        description: null,
        meta_title: null,
        meta_description: null,
        is_active: true,
        is_featured: false,
        variants: [],
      })

      if (!result.success) {
        setError(t("QUICK_ADD.ERRORS.SUBMIT_FAILED"))
        return
      }

      setName("")
      setCategoryId("")
      setBrandId("")
      setPrice("")
      setUnitsPerPack("1")
      setPackCost("")
      onCreated?.(barcode)
      onClose()
    })
  }

  return (
    <BottomSheet
      open={open}
      onOpenChange={(next) => {
        if (!next && !pending) onClose()
      }}
    >
      <BottomSheetContent
        dir={dir}
        aria-describedby={undefined}
        className="max-h-[85dvh]"
      >
        <BottomSheetHeader className="pt-0">
          <BottomSheetTitle>{t("QUICK_ADD.TITLE")}</BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto overscroll-contain px-4 pt-0 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="qa-barcode">{t("QUICK_ADD.BARCODE")}</Label>
              <Input id="qa-barcode" value={barcode} readOnly dir="ltr" />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-name">{t("QUICK_ADD.NAME")}</Label>
              <Input
                id="qa-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-[1.35fr_1fr] gap-2.5">
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="qa-price">{t("QUICK_ADD.PRICE")}</Label>
                <Input
                  id="qa-price"
                  type="number"
                  min={0}
                  step="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  dir="ltr"
                />
              </div>
              <div className="min-w-0 space-y-1.5">
                <Label htmlFor="qa-currency">{t("QUICK_ADD.CURRENCY")}</Label>
                <CurrencyPicker
                  id="qa-currency"
                  dir={dir}
                  value={currency}
                  onChange={setCurrency}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="qa-units">{t("QUICK_ADD.UNITS_PER_PACK")}</Label>
                <Input
                  id="qa-units"
                  type="number"
                  min={1}
                  step="1"
                  value={unitsPerPack}
                  onChange={(e) => setUnitsPerPack(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-pack-cost">{t("QUICK_ADD.PACK_COST")}</Label>
                <Input
                  id="qa-pack-cost"
                  type="number"
                  min={0}
                  step="1"
                  value={packCost}
                  onChange={(e) => setPackCost(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            {estimatedUnitCost !== null && (
              <p className="text-xs text-muted-foreground tabular-nums">
                {t("QUICK_ADD.ESTIMATED_UNIT_COST", {
                  cost: estimatedUnitCost,
                  currency,
                })}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="qa-category">{t("QUICK_ADD.CATEGORY")}</Label>
              <InlineSearchablePicker
                id="qa-category"
                dir={dir}
                value={categoryId}
                placeholder={t("QUICK_ADD.CATEGORY")}
                searchPlaceholder={t("QUICK_ADD.SEARCH_CATEGORY")}
                emptyText={t("QUICK_ADD.NO_RESULTS")}
                disabled={categoryPickerOptions.length === 0}
                options={categoryPickerOptions}
                onChange={setCategoryId}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-brand">{t("QUICK_ADD.BRAND")}</Label>
              <InlineSearchablePicker
                id="qa-brand"
                dir={dir}
                value={brandId}
                placeholder={t("QUICK_ADD.BRAND")}
                searchPlaceholder={t("QUICK_ADD.SEARCH_BRAND")}
                emptyText={t("QUICK_ADD.NO_RESULTS")}
                disabled={loadingBrands || brandPickerOptions.length === 0}
                options={brandPickerOptions}
                onChange={setBrandId}
              />
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={pending}
                className="h-12 flex-1 rounded-full"
              >
                {t("CLOSE")}
              </Button>
              <Button
                type="submit"
                disabled={pending}
                className="h-12 flex-1 rounded-full font-semibold"
              >
                {pending ? t("QUICK_ADD.SAVING") : t("QUICK_ADD.SAVE")}
              </Button>
            </div>
          </form>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}