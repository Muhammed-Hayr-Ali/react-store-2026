"use client"

import { useEffect, useRef, useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { ArrowLeftRightIcon, LayersIcon } from "lucide-react"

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
import { Spinner } from "@/components/ui/spinner"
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
  /** عند تمريره يعمل النموذج في وضع التعديل للمنتجات البسيطة فقط */
  editProductId?: string | null
  onClose: () => void
  onCreated?: (product: ProductItem, label: LabelData) => void
  onUpdated?: (label: LabelData) => void
}

const CURRENCY_OPTIONS: { value: PricingCurrency; label: string }[] = [
  { value: "SYP", label: "SYP" },
  { value: "USD", label: "USD" },
]

// Chrome يخمّن أن حقول النص والأرقام بطاقة دفع ويتجاهل autocomplete="off"،
// لكنه لا يعرض التعبئة التلقائية على حقول البحث (type="search")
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
    "h-10 rounded-xl [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none",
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
  const trimmed = raw.trim().replace(",", ".")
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
  if (currency === "USD") {
    return String(Number((value / 100).toFixed(2)))
  }
  return String(Math.round(value))
}

function formatMoneyMetric(value: number, currency: PricingCurrency): string {
  const digits = currency === "USD" ? 2 : 1
  return Number(value.toFixed(digits)).toLocaleString("en-US", {
    minimumFractionDigits:
      digits > 0 && value % 1 !== 0 ? Math.min(2, digits) : 0,
    maximumFractionDigits: digits,
  })
}

function sanitizeMoneyInput(raw: string, currency: PricingCurrency): string {
  const normalized = raw.replace(",", ".").replace(/[^0-9.]/g, "")
  const firstDot = normalized.indexOf(".")
  if (firstDot === -1) return normalized

  const integerPart = normalized.slice(0, firstDot)
  const decimalsRaw = normalized.slice(firstDot + 1).replace(/\./g, "")

  if (currency === "SYP") {
    return integerPart
  }

  return `${integerPart}.${decimalsRaw.slice(0, 2)}`
}

function sanitizeIntegerInput(raw: string): string {
  return raw.replace(/[^0-9]/g, "")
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
  const locale = useLocale()
  const dir = locale.startsWith("ar") ? "rtl" : "ltr"
  const isRtl = locale.startsWith("ar")
  const router = useRouter()
  const { toSypPrice, hasValidRate, storeRate } = useCurrency()
  const [pending, startTransition] = useTransition()

  const isEdit = editProductId !== null
  const [existing, setExisting] = useState<EditableProduct | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const loading = isEdit && existing === null && !loadFailed
  const editBlocked = isEdit && existing?.hasVariants === true
  const shownBarcode = isEdit ? (existing?.barcode ?? barcode ?? null) : barcode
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
    ? formatMoneyMetric(parsedPackCost / parsedUnits, currency)
    : null

  const parsedPrice = Number.parseFloat(price)
  const hasValidPrice =
    price.trim() !== "" && Number.isFinite(parsedPrice) && parsedPrice >= 0

  const parsedCompareAt = Number.parseFloat(compareAtPrice)
  const hasValidCompareAt =
    compareAtPrice.trim() !== "" &&
    Number.isFinite(parsedCompareAt) &&
    parsedCompareAt >= 0

  const convertedSypPrice =
    currency === "USD" && hasValidPrice
      ? toSypPrice({ price: parsedPrice * 100, pricingCurrency: "USD" })
      : null

  const convertedSypCompareAt =
    currency === "USD" && hasValidCompareAt
      ? toSypPrice({
          price: parsedCompareAt * 100,
          pricingCurrency: "USD",
        })
      : null

  const profitSummary =
    unitCostExact !== null && hasValidPrice
      ? (() => {
          const amount = parsedPrice - unitCostExact
          const percent =
            unitCostExact > 0 ? (amount / unitCostExact) * 100 : null
          return {
            amount,
            formattedAmount: `${amount > 0 ? "+" : ""}${formatMoneyMetric(amount, currency)}`,
            formattedPercent:
              percent !== null
                ? `${percent > 0 ? "+" : ""}${Number(percent.toFixed(1))}%`
                : null,
            isLoss: amount < 0,
          }
        })()
      : null

  const moneyInputMode = currency === "USD" ? "decimal" : "numeric"
  const sypSymbol = isRtl ? "ل.س" : "SYP"

  const handleCurrencyChange = (nextCurrency: PricingCurrency) => {
    if (nextCurrency === currency) return
    setCurrency(nextCurrency)
    setPrice((prev) => sanitizeMoneyInput(prev, nextCurrency))
    setCompareAtPrice((prev) => sanitizeMoneyInput(prev, nextCurrency))
    setPackCost((prev) => sanitizeMoneyInput(prev, nextCurrency))
  }

  useEffect(() => {
    if (!open) return

    const focusTimer = window.setTimeout(() => {
      if (!editBlocked) {
        nameInputRef.current?.focus({ preventScroll: true })
      }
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
  }, [open, editBlocked])

  useEffect(() => {
    if (!open || editProductId === null) return
    let cancelled = false

    void (async () => {
      const result = await getProductForEdit(editProductId).catch(() => null)
      if (cancelled) return
      if (!result?.success) {
        setLoadFailed(true)
        setError(t("QUICK_ADD.ERRORS.LOAD_FAILED"))
        return
      }
      const data = result.data
      const money = (value: number | null) =>
        fromStoredMoney(value, data.pricing_currency)
      setLoadFailed(false)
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
    if (editBlocked || loading || pending) return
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
        const updated = await updateProductQuick(editProductId, {
          name: trimmedName,
          pricing_currency: currency,
          price: storedPrice,
          compare_at_price: storedCompareAt,
          pack_cost: storedPackCost,
          units_per_pack: parsedUnits,
        })
        if (!updated.success) {
          setError(t("QUICK_ADD.ERRORS.UPDATE_FAILED"))
          return
        }
        onUpdated?.(label)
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
          if (editBlocked) return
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
          {loading ? (
            <div className="flex min-h-40 flex-col items-center justify-center gap-2.5 py-8 text-xs text-muted-foreground">
              <Spinner className="size-5" />
              <span>{t("QUICK_ADD.LOADING")}</span>
            </div>
          ) : editBlocked ? (
            <div className="space-y-4 py-2">
              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{error}</AlertDescription>
                </Alert>
              )}

              <div className="flex flex-col items-center gap-2.5 py-6 text-center">
                <div className="flex size-11 items-center justify-center rounded-full bg-muted text-muted-foreground">
                  <LayersIcon className="size-5" />
                </div>
                <p className="text-sm font-medium text-foreground">
                  {t("QUICK_ADD.EDIT_BLOCKED")}
                </p>
                {existing?.name && (
                  <p className="text-xs text-muted-foreground">
                    {existing.name}
                  </p>
                )}
              </div>

              <div className="flex gap-2 pt-1">
                <Button
                  type="button"
                  disabled
                  className="h-12 flex-[1.6] rounded-full font-semibold"
                >
                  {t("QUICK_ADD.EDIT_BLOCKED_BUTTON")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={onClose}
                  className="h-12 flex-1 rounded-full"
                >
                  {t("CLOSE")}
                </Button>
              </div>
            </div>
          ) : (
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
              className="space-y-3"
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
                    className="h-10 rounded-xl"
                  />
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="qa-item-label">{t("QUICK_ADD.NAME")}</Label>
                <Input
                  ref={nameInputRef}
                  id="qa-item-label"
                  name="qa-item-label"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  {...NO_AUTOFILL_PROPS}
                  autoCorrect="on"
                  spellCheck={true}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qa-currency">{t("QUICK_ADD.CURRENCY")}</Label>
                <Select
                  value={currency}
                  onValueChange={(value) =>
                    handleCurrencyChange(value === "USD" ? "USD" : "SYP")
                  }
                >
                  <SelectTrigger
                    id="qa-currency"
                    className="h-10! w-full rounded-xl px-3 font-normal"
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
                    {t("QUICK_ADD.PACK_COST")} ({currency})
                  </Label>
                  <Input
                    id="qa-field-a"
                    inputMode={moneyInputMode}
                    value={packCost}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) =>
                      setPackCost(sanitizeMoneyInput(e.target.value, currency))
                    }
                    onBlur={() => {
                      if (packCost.endsWith(".")) {
                        setPackCost(packCost.slice(0, -1))
                      }
                    }}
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
                    onFocus={(e) => e.currentTarget.select()}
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
                  <Label htmlFor="qa-field-c">
                    {t("QUICK_ADD.PRICE")} ({currency})
                  </Label>
                  <Input
                    id="qa-field-c"
                    inputMode={moneyInputMode}
                    value={price}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) =>
                      setPrice(sanitizeMoneyInput(e.target.value, currency))
                    }
                    onBlur={() => {
                      if (price.endsWith(".")) {
                        setPrice(price.slice(0, -1))
                      }
                    }}
                    required
                    dir="ltr"
                    {...NO_AUTOFILL_PROPS}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="qa-field-d">
                    {t("QUICK_ADD.COMPARE_AT_PRICE")} ({currency})
                  </Label>
                  <Input
                    id="qa-field-d"
                    inputMode={moneyInputMode}
                    value={compareAtPrice}
                    onFocus={(e) => e.currentTarget.select()}
                    onChange={(e) =>
                      setCompareAtPrice(
                        sanitizeMoneyInput(e.target.value, currency)
                      )
                    }
                    onBlur={() => {
                      if (compareAtPrice.endsWith(".")) {
                        setCompareAtPrice(compareAtPrice.slice(0, -1))
                      }
                    }}
                    dir="ltr"
                    {...NO_AUTOFILL_PROPS}
                  />
                </div>
              </div>

              {(currency === "USD" || estimatedUnitCost !== null) && (
                <div className="overflow-hidden rounded-xl border border-border/70 bg-muted/30">
                  {currency === "USD" && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-background/60 px-3.5 py-2 text-xs">
                      <div className="flex items-center gap-1.5">
                        <ArrowLeftRightIcon className="size-3.5 text-primary" />
                        <span className="text-muted-foreground">
                          {t("QUICK_ADD.PRICE")} ({sypSymbol}):
                        </span>
                        {hasValidPrice && Number.isFinite(convertedSypPrice) ? (
                          <bdi
                            dir="ltr"
                            className="font-semibold text-foreground tabular-nums"
                          >
                            {Math.round(convertedSypPrice!).toLocaleString(
                              "en-US"
                            )}{" "}
                            {sypSymbol}
                          </bdi>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                        {hasValidCompareAt &&
                          Number.isFinite(convertedSypCompareAt) &&
                          convertedSypCompareAt! > (convertedSypPrice ?? 0) && (
                            <del
                              dir="ltr"
                              className="text-[11px] text-muted-foreground tabular-nums"
                            >
                              {Math.round(
                                convertedSypCompareAt!
                              ).toLocaleString("en-US")}{" "}
                              {sypSymbol}
                            </del>
                          )}
                      </div>

                      {hasValidRate && (
                        <span
                          dir="ltr"
                          className="font-mono text-[10px] text-muted-foreground tabular-nums"
                        >
                          1 USD = {storeRate.toLocaleString("en-US")} SYP
                        </span>
                      )}
                    </div>
                  )}

                  {estimatedUnitCost !== null && (
                    <div className="grid grid-cols-3 text-xs tabular-nums">
                      <div className="flex flex-col gap-0.5 border-e border-border/60 px-3 py-2">
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {t("QUICK_ADD.UNIT_COST_LABEL")}
                        </span>
                        <bdi
                          dir="ltr"
                          className="font-semibold text-foreground"
                        >
                          {estimatedUnitCost} {currency}
                        </bdi>
                      </div>

                      <div className="flex flex-col gap-0.5 border-e border-border/60 px-3 py-2">
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {t(
                            profitSummary?.isLoss
                              ? "QUICK_ADD.LOSS_LABEL"
                              : "QUICK_ADD.PROFIT_LABEL"
                          )}
                        </span>
                        <bdi
                          dir="ltr"
                          className={cn(
                            "font-semibold",
                            !profitSummary
                              ? "text-muted-foreground"
                              : profitSummary.isLoss
                                ? "text-destructive"
                                : "text-emerald-700 dark:text-emerald-400"
                          )}
                        >
                          {profitSummary
                            ? `${profitSummary.formattedAmount} ${currency}`
                            : "—"}
                        </bdi>
                      </div>

                      <div className="flex flex-col gap-0.5 px-3 py-2">
                        <span className="text-[10px] font-medium text-muted-foreground">
                          {t("QUICK_ADD.MARGIN_LABEL")}
                        </span>
                        <bdi
                          dir="ltr"
                          className={cn(
                            "font-semibold",
                            !profitSummary?.formattedPercent
                              ? "text-muted-foreground"
                              : profitSummary.isLoss
                                ? "text-amber-700 dark:text-amber-400"
                                : "text-violet-700 dark:text-violet-400"
                          )}
                        >
                          {profitSummary?.formattedPercent ?? "—"}
                        </bdi>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <Button
                  type="button"
                  onClick={submitForm}
                  disabled={pending}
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
          )}
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}
