
"use client"

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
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
import {
  SUGGESTED_MARKUPS,
  suggestSalePrice,
} from "@/lib/actions/products/pricing"
import { generateRandomSku } from "@/lib/actions/products/sku"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type { ProductItem } from "@/lib/actions/pos/types"
import { useCurrency } from "@/lib/context/currency-context"

import type { LabelData } from "./print-label"

interface QuickAddProductSheetProps {
  open: boolean
  barcode: string | null
  onClose: () => void
  onCreated?: (product: ProductItem, label: LabelData) => void
}

const CURRENCY_OPTIONS: { value: PricingCurrency; label: string }[] = [
  { value: "SYP", label: "SYP" },
  { value: "USD", label: "USD" },
]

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

function formatUnitCostOneDecimal(packCost: number, unitsPerPack: number): string {
  const fixed = (packCost / unitsPerPack).toFixed(1)
  return fixed.endsWith(".0") ? fixed.slice(0, -2) : fixed
}

export function QuickAddProductSheet({
  open,
  barcode,
  onClose,
  onCreated,
}: QuickAddProductSheetProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const router = useRouter()
  const { toSypPrice } = useCurrency()
  const [pending, startTransition] = useTransition()

  const hasBarcode = barcode !== null && barcode.trim() !== ""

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
  const estimatedUnitCost =
    packCost.trim() !== "" &&
    Number.isFinite(parsedPackCost) &&
    parsedPackCost >= 0
      ? formatUnitCostOneDecimal(parsedPackCost, parsedUnits)
      : null

  const priceSuggestions =
    unitsPerPack.trim() === ""
      ? []
      : SUGGESTED_MARKUPS.flatMap((markup) => {
          const value = suggestSalePrice(
            parsedPackCost,
            parsedUnits,
            currency,
            markup
          )
          return value === null ? [] : [{ markup, value }]
        })

  const moneyStep = currency === "USD" ? "0.01" : "1"
  const moneyInputMode = currency === "USD" ? "decimal" : "numeric"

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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    setError(null)

    const trimmedName = name.trim()
    if (!trimmedName) {
      setError(t("QUICK_ADD.ERRORS.NAME_REQUIRED"))
      return
    }

    const generatedSku = generateRandomSku(trimmedName)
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

    startTransition(async () => {
      const result = await createProduct({
        name: trimmedName,
        slug: toSlug(trimmedName, barcode),
        category_id: null,
        brand_id: null,
        default_image_url: "/products/placeholder-product.png",
        barcode: hasBarcode ? barcode.trim() : null,
        sku: generatedSku,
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
      onCreated?.(result.product, {
        name: trimmedName,
        price: displayPrice,
        compareAtPrice: displayCompareAt,
        currency,
        barcode: hasBarcode ? barcode.trim() : null,
        sku: generatedSku,
        toSypLabel,
      })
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
          <BottomSheetTitle>{t("QUICK_ADD.TITLE")}</BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto overscroll-contain px-4 pt-0 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <form onSubmit={handleSubmit} className="space-y-3.5">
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
                  value={barcode}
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
                data-form-type="other"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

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
                <Label htmlFor="qa-pack-cost">{t("QUICK_ADD.PACK_COST")}</Label>
                <Input
                  id="qa-pack-cost"
                  type="number"
                  min={0}
                  step={moneyStep}
                  inputMode={moneyInputMode}
                  value={packCost}
                  onChange={(e) => setPackCost(e.target.value)}
                  dir="ltr"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="qa-units">
                  {t("QUICK_ADD.UNITS_PER_PACK")}
                </Label>
                <Input
                  id="qa-units"
                  type="number"
                  min={1}
                  step="1"
                  inputMode="numeric"
                  value={unitsPerPack}
                  onChange={(e) => setUnitsPerPack(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            {estimatedUnitCost !== null && (
              <div className="rounded-xl border border-border/60 bg-muted/40 px-3 py-2 text-xs text-muted-foreground tabular-nums">
                {t("QUICK_ADD.ESTIMATED_UNIT_COST", {
                  cost: estimatedUnitCost,
                  currency,
                })}
              </div>
            )}

            {priceSuggestions.length > 0 && (
              <div className="space-y-1.5">
                <span className="text-xs text-muted-foreground">
                  {t("QUICK_ADD.SUGGESTED_PRICE")}
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {priceSuggestions.map(({ markup, value }) => {
                    const selected = price !== "" && Number(price) === value
                    return (
                      <Button
                        key={markup}
                        type="button"
                        variant={selected ? "default" : "outline"}
                        aria-pressed={selected}
                        onClick={() => setPrice(String(value))}
                        className="h-12 flex-col gap-0 rounded-2xl tabular-nums"
                      >
                        <bdi className="text-sm font-bold">
                          {value.toLocaleString("en-US")}
                        </bdi>
                        <bdi className="text-[10px] opacity-70">+{markup}%</bdi>
                      </Button>
                    )
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1.5">
                <Label htmlFor="qa-price">{t("QUICK_ADD.PRICE")}</Label>
                <Input
                  id="qa-price"
                  type="number"
                  min={0}
                  step={moneyStep}
                  inputMode={moneyInputMode}
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  dir="ltr"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="qa-compare-at">
                  {t("QUICK_ADD.COMPARE_AT_PRICE")}
                </Label>
                <Input
                  id="qa-compare-at"
                  type="number"
                  min={0}
                  step={moneyStep}
                  inputMode={moneyInputMode}
                  value={compareAtPrice}
                  onChange={(e) => setCompareAtPrice(e.target.value)}
                  dir="ltr"
                />
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <Button
                type="submit"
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
          </form>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}