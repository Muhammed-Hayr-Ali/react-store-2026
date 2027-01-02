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
  DialogBody,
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
  const cell = "flex flex-col gap-0.5 px-3.5 py-2.5"
  const label = "text-[10px] font-medium text-muted-foreground"

  return (
    <div className="grid grid-cols-3 divide-x divide-border/50 rounded-2xl bg-background text-xs tabular-nums rtl:divide-x-reverse">
      <div className={cell}>
        <span className={label}>{t("QUICK_ADD.UNIT_COST_LABEL")}</span>
        <bdi dir="ltr" className="font-semibold text-foreground">
          {format(unitCost)} {currency}
        </bdi>
      </div>

      {price > 0 && (
        <>
          <div className={cell}>
            <span className={label}>
              {t(isLoss ? "QUICK_ADD.LOSS_LABEL" : "QUICK_ADD.PROFIT_LABEL")}
            </span>
            <bdi
              dir="ltr"
              className={cn(
                "font-semibold",
                isLoss
                  ? "text-destructive"
                  : "text-emerald-700 dark:text-emerald-400"
              )}
            >
              {sign(profit)}
              {format(profit)} {currency}
            </bdi>
          </div>

          {percent !== null && (
            <div className={cell}>
              <span className={label}>{t("QUICK_ADD.MARGIN_LABEL")}</span>
              <bdi
                dir="ltr"
                className={cn(
                  "font-semibold",
                  isLoss
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-violet-700 dark:text-violet-400"
                )}
              >
                {sign(percent)}
                {format(percent, 1)}%
              </bdi>
            </div>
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
        className="gap-2.5 rounded-[2rem] border-0 bg-muted/60 p-2 sm:max-w-lg sm:p-3"
      >
        <DialogHeader className="rounded-3xl bg-background px-5 py-4 text-start">
          <div className="flex min-h-8 items-center gap-3 pe-8">
            <DialogTitle className="flex items-center gap-2.5 text-sm font-semibold">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
                <ScanBarcodeIcon className="size-4" />
              </span>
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

        <DialogBody
          className="rounded-3xl bg-background"
          contentClassName="p-3"
        >
          <InlineScanner
            active={open}
            torchSlot={torchSlot}
            onStop={() => onOpenChange(false)}
            onDetected={(code) => {
              onDetected(code)
              onOpenChange(false)
            }}
          />
        </DialogBody>
      </DialogContent>
    </Dialog>
  )
}