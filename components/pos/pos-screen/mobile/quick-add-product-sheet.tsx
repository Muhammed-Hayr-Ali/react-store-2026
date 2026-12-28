"use client"

import { useEffect, useState, useTransition, type FormEvent } from "react"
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
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select"
import { getBrands } from "@/lib/actions/brands/queries/get-brands"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { createProduct } from "@/lib/actions/products/mutations/create"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type { Category } from "../shared/logic"

type BrandOption = Pick<BrandRecord, "id" | "name" | "name_ar">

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
  const [currency, setCurrency] = useState<PricingCurrency>("SYP")
  const [stockQuantity, setStockQuantity] = useState("1")
  const [lowStockThreshold, setLowStockThreshold] = useState("5")
  const [trackInventory, setTrackInventory] = useState(true)
  const [imageUrl, setImageUrl] = useState("")
  const [error, setError] = useState<string | null>(null)

  const brandOptions = hasExternalBrands ? (brands ?? []) : fetchedBrands
  const effectiveCategoryId = categoryId || categories[0]?.id || ""
  const effectiveBrandId = brandId || brandOptions[0]?.id || ""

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
        default_image_url: imageUrl.trim() || "/images/placeholder-product.png",
        barcode: barcode.trim() || null,
        sku: null,
        pricing_currency: currency,
        price: price.trim() || "0",
        compare_at_price: null,
        pack_cost: null,
        units_per_pack: 1,
        stock_quantity: trackInventory ? stockQuantity.trim() || "0" : "0",
        low_stock_threshold: lowStockThreshold.trim() || "0",
        track_inventory: trackInventory,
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
      setImageUrl("")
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
        <BottomSheetBody className="overflow-y-auto px-4 pb-6 pt-0">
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

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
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
              <div className="space-y-1.5">
                <Label htmlFor="qa-currency">{t("QUICK_ADD.CURRENCY")}</Label>
                <NativeSelect
                  id="qa-currency"
                  value={currency}
                  onChange={(e) =>
                    setCurrency(e.target.value === "USD" ? "USD" : "SYP")
                  }
                >
                  <NativeSelectOption value="SYP">SYP</NativeSelectOption>
                  <NativeSelectOption value="USD">USD</NativeSelectOption>
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="qa-category">{t("QUICK_ADD.CATEGORY")}</Label>
                <NativeSelect
                  id="qa-category"
                  value={effectiveCategoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  required
                >
                  {categories.map((c) => (
                    <NativeSelectOption key={c.id} value={c.id}>
                      {dir === "rtl" ? c.name_ar || c.name : c.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qa-brand">{t("QUICK_ADD.BRAND")}</Label>
                <NativeSelect
                  id="qa-brand"
                  value={effectiveBrandId}
                  onChange={(e) => setBrandId(e.target.value)}
                  disabled={loadingBrands || brandOptions.length === 0}
                  required
                >
                  {brandOptions.map((b) => (
                    <NativeSelectOption key={b.id} value={b.id}>
                      {dir === "rtl" ? b.name_ar || b.name : b.name}
                    </NativeSelectOption>
                  ))}
                </NativeSelect>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="qa-stock">{t("QUICK_ADD.STOCK")}</Label>
                <Input
                  id="qa-stock"
                  type="number"
                  min={0}
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  disabled={!trackInventory}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-threshold">
                  {t("QUICK_ADD.LOW_STOCK_THRESHOLD")}
                </Label>
                <Input
                  id="qa-threshold"
                  type="number"
                  min={0}
                  value={lowStockThreshold}
                  onChange={(e) => setLowStockThreshold(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="qa-image">{t("QUICK_ADD.IMAGE_URL")}</Label>
              <Input
                id="qa-image"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="https://..."
                dir="ltr"
              />
            </div>

            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={trackInventory}
                onChange={(e) => setTrackInventory(e.target.checked)}
                className="size-4 rounded"
              />
              <span>{t("QUICK_ADD.TRACK_INVENTORY")}</span>
            </label>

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