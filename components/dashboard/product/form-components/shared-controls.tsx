"use client"

/**
 * @file components/dashboard/product/form-components/shared-controls.tsx
 * @description Shared UI controls for ProductForm: field errors, currency picker, pricing margin summary, and barcode scanner dialog.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import type { FieldError as RHFFieldError } from "react-hook-form"
import { ChevronsUpDownIcon, ScanBarcodeIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FieldError } from "@/components/ui/field"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { cn } from "@/lib/utils"
import { InlineScanner } from "../inline-scanner"

export function ProductFieldError({ error }: { error?: RHFFieldError }) {
  const t = useTranslations("ProductForm")

  if (!error) return null

  const message = error.message ?? ""
  const translatedMessage =
    message && t.has(message as never) ? t(message as never) : message

  return <FieldError errors={[{ ...error, message: translatedMessage }]} />
}

export function CurrencyPicker({
  value,
  onChange,
  disabled,
}: {
  value: PricingCurrency
  onChange: (value: PricingCurrency) => void
  disabled?: boolean
}) {
  const t = useTranslations("ProductForm")
  const [open, setOpen] = React.useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          aria-label={t("PRICING_CURRENCY")}
          className="h-8 shrink-0 cursor-pointer gap-1.5 rounded-full bg-muted/60 px-3 text-xs hover:bg-muted"
        >
          {value}
          <ChevronsUpDownIcon className="size-3.5 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-40 gap-0 rounded-2xl p-1">
        {(["SYP", "USD"] as const).map((currency) => (
          <Button
            key={currency}
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={value === currency}
            onClick={() => {
              onChange(currency)
              setOpen(false)
            }}
            className={cn(
              "h-8 w-full cursor-pointer justify-start rounded-xl text-xs",
              value === currency && "bg-muted font-semibold"
            )}
          >
            {t(`CURRENCY_${currency}`)}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  )
}

export function PricingSummary({
  price,
  packCost,
  unitsPerPack,
  currency,
}: {
  price: number
  packCost: unknown
  unitsPerPack: unknown
  currency: PricingCurrency
}) {
  const t = useTranslations("POS")
  if (packCost === null || packCost === undefined || packCost === "")
    return null

  const cost = Number(packCost)
  if (!Number.isFinite(cost) || cost < 0) return null

  const scale = currency === "USD" ? 100 : 1
  const unitCost = cost / scale / Math.max(1, Number(unitsPerPack) || 1)
  const profit = price / scale - unitCost
  const percent = unitCost > 0 ? (profit / unitCost) * 100 : null
  const isLoss = profit < 0
  const format = (value: number, digits = currency === "USD" ? 2 : 1) =>
    String(Number(value.toFixed(digits)))
  const sign = (value: number) => (value > 0 ? "+" : "")
  const chip =
    "inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-2 py-2 text-center font-semibold"

  return (
    <div className="col-span-2 grid grid-cols-3 gap-2 py-1 text-xs tabular-nums">
      <span
        className={cn(
          chip,
          "bg-blue-500/12 text-blue-700 dark:text-blue-400"
        )}
      >
        <span>{t("QUICK_ADD.UNIT_COST_LABEL")}</span>
        <bdi dir="ltr">
          {format(unitCost)} {currency}
        </bdi>
      </span>

      {price > 0 && (
        <>
          <span
            className={cn(
              chip,
              isLoss
                ? "bg-destructive/12 text-destructive"
                : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
            )}
          >
            <span>
              {t(isLoss ? "QUICK_ADD.LOSS_LABEL" : "QUICK_ADD.PROFIT_LABEL")}
            </span>
            <bdi dir="ltr">
              {sign(profit)}
              {format(profit)} {currency}
            </bdi>
          </span>

          {percent !== null && (
            <span
              className={cn(
                chip,
                isLoss
                  ? "bg-amber-500/15 text-amber-700 dark:text-amber-400"
                  : "bg-violet-500/12 text-violet-700 dark:text-violet-400"
              )}
            >
              <span>{t("QUICK_ADD.MARGIN_LABEL")}</span>
              <bdi dir="ltr">
                {sign(percent)}
                {format(percent, 1)}%
              </bdi>
            </span>
          )}
        </>
      )}
    </div>
  )
}

export function BarcodeScannerDialog({
  open,
  onOpenChange,
  onDetected,
  title,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onDetected: (code: string) => void
  title: string
}) {
  const isAr = useLocale().startsWith("ar")
  const [torchSlot, setTorchSlot] = React.useState<HTMLDivElement | null>(null)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={isAr ? "rtl" : "ltr"}
        className="rounded-3xl sm:max-w-lg"
      >
        <DialogHeader className="text-start">
          <div className="flex min-h-8 items-center gap-3 pe-8">
            <DialogTitle className="flex items-center gap-2 text-sm">
              <ScanBarcodeIcon className="size-4 text-primary" />
              <span>{title}</span>
            </DialogTitle>
            <div ref={setTorchSlot} />
          </div>
          <DialogDescription className="text-xs">
            
            {isAr
              ? "وجّه الكاميرا نحو الباركود ليتم التقاطه تلقائياً."
              : "Point the camera at the barcode to capture it automatically."}
          </DialogDescription>
        </DialogHeader>

        <InlineScanner
          active={open}
          torchSlot={torchSlot}
          onStop={() => onOpenChange(false)}
          onDetected={(code) => {
            onDetected(code)
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}