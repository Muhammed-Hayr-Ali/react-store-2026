"use client"

import {
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react"
import { useRouter } from "next/navigation"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { createProduct } from "@/lib/actions/products/mutations/create"
import { generateRandomSku } from "@/lib/actions/products/sku"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type { ProductItem } from "@/lib/actions/pos/types"
import { useCurrency } from "@/lib/context/currency-context"
import { cn } from "@/lib/utils"

import type { LabelData } from "./print-label"
import {
  getProductForEdit,
  updateProductQuick,
  type EditableProduct,
} from "../shared/product-edit"

interface QuickAddProductSheetProps {
  open: boolean
  barcode: string | null
  /** عند تمريره يعمل النموذج في وضع التعديل */
  editProductId?: string | null
  onClose: () => void
  onCreated?: (product: ProductItem, label: LabelData) => void
  onUpdated?: (label: LabelData) => void
}

const CURRENCY_OPTIONS: { value: PricingCurrency; label: string }[] = [
  { value: "SYP", label: "SYP" },
  { value: "USD", label: "USD" },
]

// حقول الأرقام: Chrome يخمّن أنها بطاقة دفع ويتجاهل autocomplete="off"،
// لكنه لا يعرض التعبئة التلقائية على حقول البحث
const NO_AUTOFILL_PROPS = {
  type: "search",
  enterKeyHint: "done",
  autoComplete: "off",
  autoCorrect: "off",
  autoCapitalize: "off",
  spellCheck: false,
  "data-1p-ignore": "true",
  "data-lpignore": "true",
  "data-bwignore": "true",
  "data-form-type": "other",
  className:
    "[&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
} as const

function toSlug(name: string, barcode: string | null): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
  const suffix = barcode?.trim().slice(-6) || Date.now().toString(36)
  return base ? `${base}-${suffix}` : `product-${suffix}`
}

function toStoredMoney(
  raw: string,
  currency: PricingCurrency,
  emptyValue: number | null
): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return emptyValue
  const parsed = Number(trimmed)
  if (!Number.isFinite(parsed) || parsed < 0) return emptyValue
  if (currency === "USD") {
    return Math.round(Number((parsed * 100).toFixed(6)))
  }
  return Math.round(parsed)
}

function fromStoredMoney(
  value: number | null,
  currency: PricingCurrency
): string {
  if (value === null) return ""
  return String(currency === "USD" ? value / 100 : value)
}

function formatOneDecimal(value: number): string {
  const fixed = value.toFixed(1)
  return fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed
}

function formatUnitCostOneDecimal(
  packCost: number,
  unitsPerPack: number
): string {
  return formatOneDecimal(packCost / unitsPerPack)
}

export function QuickAddProductSheet({
  open,
  barcode,
  editProductId = null,
  onClose,
  onCreated,
  onUpdated,
}: QuickAddProductSheetProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const router = useRouter()
  const { toSypPrice } = useCurrency()
  const [pending, startTransition] = useTransition()

  const isEdit = editProductId !== null
  const [existing, setExisting] = useState<EditableProduct | null>(null)
  const loading = isEdit && existing === null
  const hidePrices = existing?.hasVariants === true
  const shownBarcode = isEdit ? (existing?.barcode ?? null) : barcode
  const hasBarcode = shownBarcode !== null && shownBarcode.trim() !== ""

  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [compareAtPrice, setCompareAtPrice] = useState("")
  const [currency, setCurrency] = useState<PricingCurrency>("SYP")
  const [unitsPerPack, setUnitsPerPack] = useState("")
  const [packCost, setPackCost] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [keyboardInset, setKeyboardInset] = useState(0)

  const nameInputRef = useRef<HTMLInputElement>(null)

  const effectiveKeyboardInset = open ? keyboardInset : 0

  const parsedUnits = Math.max(1, Number.parseInt(unitsPerPack || "1", 10) || 1)
  const parsedPackCost = Number.parseFloat(packCost)
  const hasValidPackCost =
    packCost.trim() !== "" &&
    Number.isFinite(parsedPackCost) &&
    parsedPackCost >= 0

  const unitCostExact = hasValidPackCost ? parsedPackCost / parsedUnits : null
  const estimatedUnitCost = hasValidPackCost
    ? formatUnitCostOneDecimal(parsedPackCost, parsedUnits)
    : null

  const parsedPrice = Number.parseFloat(price)
  const hasValidPrice =
    price.trim() !== "" && Number.isFinite(parsedPrice) && parsedPrice >= 0

  const profitSummary =
    unitCostExact !== null && hasValidPrice
      ? (() => {
          const amount = parsedPrice - unitCostExact
          const percent =
            unitCostExact > 0 ? (amount / unitCostExact) * 100 : null
          return {
            amount,
            formattedAmount: `${amount > 0 ? "+" : ""}${formatOneDecimal(amount)}`,
            formattedPercent:
              percent !== null
                ? `${percent > 0 ? "+" : ""}${formatOneDecimal(percent)}%`
                : null,
            isLoss: amount < 0,
          }
        })()
      : null

  const moneyInputMode = currency === "USD" ? "decimal" : "numeric"

  const sanitizeDecimalInput = (raw: string): string => {
    const cleaned = raw.replace(/[^0-9.]/g, "")
    const firstDot = cleaned.indexOf(".")
    if (firstDot === -1) return cleaned
    return (
      cleaned.slice(0, firstDot + 1) +
      cleaned.slice(firstDot + 1).replace(/\./g, "")
    )
  }

  const sanitizeIntegerInput = (raw: string): string =>
    raw.replace(/[^0-9]/g, "")

  useEffect(() => {
    if (!open) return

    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus({ preventScroll: true })
    }, 120)

    const viewport = window.visualViewport
    const updateKeyboardInset = () => {
      if (!viewport) {
        setKeyboardInset(0)
        return
      }
      const overlap = Math.max(
        0,
        Math.round(window.innerHeight - viewport.height - viewport.offsetTop)
      )
      setKeyboardInset(overlap)
    }

    const initialTimer = window.setTimeout(updateKeyboardInset, 0)
    viewport?.addEventListener("resize", updateKeyboardInset)
    viewport?.addEventListener("scroll", updateKeyboardInset)

    return () => {
      window.clearTimeout(focusTimer)
      window.clearTimeout(initialTimer)
      viewport?.removeEventListener("resize", updateKeyboardInset)
      viewport?.removeEventListener("scroll", updateKeyboardInset)
    }
  }, [open])

  // المكوّن يُعاد إنشاؤه لكل منتج (key) لذا يكفي التحميل مرة واحدة
  useEffect(() => {
    if (!open || editProductId === null) return
    let cancelled = false

    void (async () => {
      const result = await getProductForEdit(editProductId).catch(() => null)
      if (cancelled) return
      if (!result?.success) {
        setError(t("QUICK_ADD.ERRORS.LOAD_FAILED"))
        return
      }
      const data = result.data
      const money = (value: number | null) =>
        fromStoredMoney(value, data.pricing_currency)
      setExisting(data)
      setName(data.name)
      setCurrency(data.pricing_currency)
      setPrice(money(data.price))
      setCompareAtPrice(money(data.compare_at_price))
      setPackCost(money(data.pack_cost))
      setUnitsPerPack(String(data.units_per_pack))
    })()

    return () => {
      cancelled = true
    }
  }, [open, editProductId, t])

  const submitForm = () => {
    if (loading || pending) return
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError(t("QUICK_ADD.ERRORS.NAME_REQUIRED"))
      return
    }

    const generatedSku = isEdit ? null : generateRandomSku(trimmedName)
    const displayPrice = price.trim() || "0"
    const displayCompareAt = compareAtPrice.trim() || null
    const storedPrice = toStoredMoney(displayPrice, currency, 0) ?? 0
    const storedCompareAt = toStoredMoney(compareAtPrice, currency, null)
    const storedPackCost = toStoredMoney(packCost, currency, null)

    const toSypLabel = (amount: number, curr: "SYP" | "USD") => {
      const syp =
        curr === "USD"
          ? toSypPrice({ price: amount * 100, pricingCurrency: "USD" })
          : Math.round(amount)
      const safe = Number.isFinite(syp) ? Math.round(syp) : 0
      return `${safe.toLocaleString("en-US")} ل.س`
    }

    const label: LabelData = {
      name: trimmedName,
      price: displayPrice,
      compareAtPrice: displayCompareAt,
      currency,
      barcode: hasBarcode ? shownBarcode.trim() : null,
      sku: isEdit ? (existing?.sku ?? null) : generatedSku,
      toSypLabel,
    }

    startTransition(async () => {
      if (editProductId !== null) {
        // منتج بخيارات: الأسعار تخص الخيارات فلا نلمسها
        const updated = await updateProductQuick(
          editProductId,
          hidePrices
            ? { name: trimmedName }
            : {
                name: trimmedName,
                pricing_currency: currency,
                price: storedPrice,
                compare_at_price: storedCompareAt,
                pack_cost: storedPackCost,
                units_per_pack: parsedUnits,
              }
        )
        if (!updated.success) {
          setError(t("QUICK_ADD.ERRORS.UPDATE_FAILED"))
          return
        }
        if (!hidePrices) onUpdated?.(label)
        router.refresh()
        onClose()
        return
      }

      const result = await createProduct({
        name: trimmedName,
        slug: toSlug(trimmedName, barcode),
        category_id: null,
        brand_id: null,
        default_image_url: "/products/placeholder-product.png",
        barcode: hasBarcode ? shownBarcode.trim() : null,
        sku: generatedSku!,
        pricing_currency: currency,
        price: storedPrice,
        compare_at_price: storedCompareAt,
        pack_cost: storedPackCost,
        units_per_pack: parsedUnits,
        stock_quantity: 0,
        low_stock_threshold: 0,
        track_inventory: false,
        expiration_date: null,
        description: null,
        meta_title: null,
        meta_description: null,
        is_active: false,
        is_featured: false,
        variants: [],
      })

      if (!result.success) {
        setError(t("QUICK_ADD.ERRORS.SUBMIT_FAILED"))
        return
      }

      setName("")
      setPrice("")
      setCompareAtPrice("")
      setUnitsPerPack("")
      setPackCost("")
      onCreated?.(result.product, label)
      router.refresh()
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
        onOpenAutoFocus={(event: Event) => {
          event.preventDefault()
          window.requestAnimationFrame(() => {
            nameInputRef.current?.focus({ preventScroll: true })
          })
        }}
        style={{
          bottom:
            effectiveKeyboardInset > 0
              ? `${effectiveKeyboardInset + 12}px`
              : undefined,
        }}
        className="z-70 max-h-[85dvh] transition-[bottom] duration-150"
      >
        <BottomSheetHeader className="pt-0 pb-4.5">
          <BottomSheetTitle>
            {t(isEdit ? "QUICK_ADD.EDIT_TITLE" : "QUICK_ADD.TITLE")}
          </BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto overscroll-contain px-4 pt-0 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div
            onKeyDown={(event) => {
              if (
                event.key === "Enter" &&
                (event.target as HTMLElement)?.tagName !== "TEXTAREA"
              ) {
                event.preventDefault()
                submitForm()
              }
            }}
            className="space-y-3.5"
          >
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {hasBarcode && (
              <div className="space-y-1.5">
                <Label htmlFor="qa-barcode">{t("QUICK_ADD.BARCODE")}</Label>
                <Input
                  id="qa-barcode"
                  value={shownBarcode}
                  readOnly
                  tabIndex={-1}
                  dir="ltr"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="qa-name">{t("QUICK_ADD.NAME")}</Label>
              <Input
                ref={nameInputRef}
                id="qa-name"
                type="text"
                autoComplete="off"
                autoCorrect="on"
                spellCheck={true}
                data-1p-ignore="true"
                data-lpignore="true"
                data-bwignore="true"
                data-form-type="other"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            {!hidePrices && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="qa-currency">{t("QUICK_ADD.CURRENCY")}</Label>
                  <Select
                    value={currency}
                    onValueChange={(value) =>
                      setCurrency(value === "USD" ? "USD" : "SYP")
                    }
                  >
                    <SelectTrigger
                      id="qa-currency"
                      className="h-11 w-full rounded-xl px-3 font-normal"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent dir={dir} className="z-80">
                      {CURRENCY_OPTIONS.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="qa-field-a">
                      {t("QUICK_ADD.PACK_COST")}
                    </Label>
                    <Input
                      id="qa-field-a"
                      inputMode={moneyInputMode}
                      value={packCost}
                      onChange={(e) =>
                        setPackCost(sanitizeDecimalInput(e.target.value))
                      }
                      dir="ltr"
                      {...NO_AUTOFILL_PROPS}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="qa-field-b">
                      {t("QUICK_ADD.UNITS_PER_PACK")}
                    </Label>
                    <Input
                      id="qa-field-b"
                      inputMode="numeric"
                      value={unitsPerPack}
                      onChange={(e) =>
                        setUnitsPerPack(sanitizeIntegerInput(e.target.value))
                      }
                      dir="ltr"
                      {...NO_AUTOFILL_PROPS}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1.5">
                    <Label htmlFor="qa-field-c">{t("QUICK_ADD.PRICE")}</Label>
                    <Input
                      id="qa-field-c"
                      inputMode={moneyInputMode}
                      value={price}
                      onChange={(e) =>
                        setPrice(sanitizeDecimalInput(e.target.value))
                      }
                      required
                      dir="ltr"
                      {...NO_AUTOFILL_PROPS}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="qa-field-d">
                      {t("QUICK_ADD.COMPARE_AT_PRICE")}
                    </Label>
                    <Input
                      id="qa-field-d"
                      inputMode={moneyInputMode}
                      value={compareAtPrice}
                      onChange={(e) =>
                        setCompareAtPrice(sanitizeDecimalInput(e.target.value))
                      }
                      dir="ltr"
                      {...NO_AUTOFILL_PROPS}
                    />
                  </div>
                </div>

                {estimatedUnitCost !== null && (
                  <div className="grid grid-cols-3 gap-2 py-1 text-xs tabular-nums">
                    <span className="inline-flex min-h-9 items-center justify-center gap-1 rounded-full bg-blue-500/10 px-2 py-2 text-center font-semibold text-blue-700 dark:text-blue-400">
                      <span>{t("QUICK_ADD.UNIT_COST_LABEL")}</span>
                      <bdi dir="ltr">
                        {estimatedUnitCost} {currency}
                      </bdi>
                    </span>

                    {profitSummary && (
                      <>
                        <span
                          className={cn(
                            "inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-2 py-2 text-center font-semibold",
                            profitSummary.isLoss
                              ? "bg-destructive/10 text-destructive"
                              : "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                          )}
                        >
                          <span>
                            {t(
                              profitSummary.isLoss
                                ? "QUICK_ADD.LOSS_LABEL"
                                : "QUICK_ADD.PROFIT_LABEL"
                            )}
                          </span>
                          <bdi dir="ltr">
                            {profitSummary.formattedAmount} {currency}
                          </bdi>
                        </span>

                        {profitSummary.formattedPercent && (
                          <span
                            className={cn(
                              "inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-2 py-2 text-center font-semibold",
                              profitSummary.isLoss
                                ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                                : "bg-violet-500/10 text-violet-700 dark:text-violet-400"
                            )}
                          >
                            <span>{t("QUICK_ADD.MARGIN_LABEL")}</span>
                            <bdi dir="ltr">
                              {profitSummary.formattedPercent}
                            </bdi>
                          </span>
                        )}
                      </>
                    )}
                  </div>
                )}
              </>
            )}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                onClick={submitForm}
                disabled={pending || loading}
                className="h-12 flex-[1.6] rounded-full font-semibold"
              >
                {pending ? t("QUICK_ADD.SAVING") : t("QUICK_ADD.SAVE")}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onClose}
                disabled={pending}
                className="h-12 flex-1 rounded-full"
              >
                {t("CLOSE")}
              </Button>
            </div>
          </div>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}