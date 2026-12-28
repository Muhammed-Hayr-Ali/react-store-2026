"use client"

import {
  useEffect,
  useMemo,
  useState,
  useTransition,
  type FormEvent,
} from "react"
import { Check, ChevronsUpDown } from "lucide-react"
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
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { getBrands } from "@/lib/actions/brands/queries/get-brands"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { createProduct } from "@/lib/actions/products/mutations/create"
import { cn } from "@/lib/utils"
import type { Category } from "../shared/logic"

type BrandOption = Pick<BrandRecord, "id" | "name" | "name_ar">

interface PickerOption {
  id: string
  label: string
  keywords: string
}

interface SearchablePickerProps {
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

function SearchablePicker({
  id,
  dir,
  value,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled,
  options,
  onChange,
}: SearchablePickerProps) {
  const [open, setOpen] = useState(false)
  const selected = options.find((o) => o.id === value)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="h-11 w-full justify-between rounded-xl px-3 text-start font-normal"
        >
          <span className="truncate">
            {selected ? selected.label : placeholder}
          </span>
          <ChevronsUpDown className="ms-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        dir={dir}
        align="start"
        className="w-[var(--radix-popover-trigger-width)] rounded-xl p-0"
      >
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList className="max-h-56">
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option.id}
                  value={`${option.label} ${option.keywords}`}
                  onSelect={() => {
                    onChange(option.id)
                    setOpen(false)
                  }}
                >
                  <Check
                    className={cn(
                      "me-2 size-4",
                      value === option.id ? "opacity-100" : "opacity-0"
                    )}
                  />
                  <span className="truncate">{option.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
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
  const [categoryId, setCategoryId] = useState(() => categories[0]?.id ?? "")
  const [brandId, setBrandId] = useState(() => brands?.[0]?.id ?? "")
  const [price, setPrice] = useState("")
  const [error, setError] = useState<string | null>(null)

  const brandOptions = useMemo(
    () => (hasExternalBrands ? (brands ?? []) : fetchedBrands),
    [hasExternalBrands, brands, fetchedBrands]
  )

  const categoryPickerOptions = useMemo<PickerOption[]>(
    () =>
      categories.map((c) => ({
        id: c.id,
        label: dir === "rtl" ? c.name_ar || c.name : c.name,
        keywords: `${c.name} ${c.name_ar ?? ""}`,
      })),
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

  const effectiveCategoryId = categoryId || categoryPickerOptions[0]?.id || ""
  const effectiveBrandId = brandId || brandPickerOptions[0]?.id || ""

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
            if (res.data[0]?.id) {
              setBrandId((prev) => prev || res.data[0].id)
            }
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
    if (!effectiveCategoryId) {
      setError(t("QUICK_ADD.ERRORS.CATEGORY_REQUIRED"))
      return
    }
    if (!effectiveBrandId) {
      setError(t("QUICK_ADD.ERRORS.BRAND_REQUIRED"))
      return
    }

    startTransition(async () => {
      const result = await createProduct({
        name: trimmedName,
        slug: toSlug(trimmedName, barcode),
        category_id: effectiveCategoryId,
        brand_id: effectiveBrandId,
        default_image_url: "/images/placeholder-product.svg",
        barcode: barcode.trim() || null,
        sku: null,
        pricing_currency: "SYP",
        price: price.trim() || "0",
        compare_at_price: null,
        pack_cost: null,
        units_per_pack: 1,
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
      setPrice("")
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
      <BottomSheetContent dir={dir} aria-describedby={undefined}>
        <BottomSheetHeader className="pt-0">
          <BottomSheetTitle>{t("QUICK_ADD.TITLE")}</BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto px-4 pt-0 pb-6">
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

            <div className="space-y-1.5">
              <Label htmlFor="qa-price">{t("QUICK_ADD.PRICE")} (SYP)</Label>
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

            <div className="space-y-1.5">
              <Label htmlFor="qa-category">{t("QUICK_ADD.CATEGORY")}</Label>
              <SearchablePicker
                id="qa-category"
                dir={dir}
                value={effectiveCategoryId}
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
              <SearchablePicker
                id="qa-brand"
                dir={dir}
                value={effectiveBrandId}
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
