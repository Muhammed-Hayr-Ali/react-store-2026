"use client"

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react"
import { Check, ChevronDown } from "lucide-react"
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
import { createProduct } from "@/lib/actions/products/mutations/create"
import { generateRandomSku } from "@/lib/actions/products/sku"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { cn } from "@/lib/utils"

interface QuickAddProductSheetProps {
  open: boolean
  barcode: string | null
  onClose: () => void
  onCreated?: (barcode: string | null) => void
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

export function QuickAddProductSheet({
  open,
  barcode,
  onClose,
  onCreated,
}: QuickAddProductSheetProps) {
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const [pending, startTransition] = useTransition()

  const hasBarcode = barcode !== null && barcode.trim() !== ""

  const [name, setName] = useState("")
  const [price, setPrice] = useState("")
  const [currency, setCurrency] = useState<PricingCurrency>("SYP")
  const [unitsPerPack, setUnitsPerPack] = useState("1")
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
      ? Math.round(parsedPackCost / parsedUnits)
      : null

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

    startTransition(async () => {
      const result = await createProduct({
        name: trimmedName,
        slug: toSlug(trimmedName, barcode),
        category_id: null,
        brand_id: null,
        default_image_url: "/images/placeholder-product.png",
        barcode: hasBarcode ? barcode.trim() : null,
        sku: generatedSku,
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