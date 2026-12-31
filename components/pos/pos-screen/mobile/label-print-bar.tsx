"use client"

/** شريط طباعة بطاقة المنتج المضاف حديثاً. */
import { useState } from "react"
import { Loader2, Printer, X } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"

import { MoneyValue } from "./money-value"
import { printLabel, type LabelData } from "./print-label"

interface LabelPrintBarProps {
  label: LabelData
  onClose: () => void
}

export function LabelPrintBar({ label, onClose }: LabelPrintBarProps) {
  const t = useTranslations("POS")
  const [printing, setPrinting] = useState(false)

  const amount = Number(label.price)
  const price = amount > 0 ? label.toSypLabel?.(amount, label.currency) : null

  const print = async () => {
    setPrinting(true)
    try {
      await printLabel(label)
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="animate-in space-y-2.5 rounded-3xl border border-border/60 bg-card p-2.5 shadow-sm duration-200 fade-in slide-in-from-bottom-2">
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 ps-2">
          <bdi className="block truncate text-sm font-semibold">
            {label.name}
          </bdi>
          {price && (
            <MoneyValue
              formatted={price}
              className="text-lg font-bold tabular-nums"
            />
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("CLOSE")}
          onClick={onClose}
          className="size-9 shrink-0 self-start rounded-full text-muted-foreground"
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>

      <Button
        type="button"
        onClick={print}
        disabled={printing}
        aria-busy={printing}
        className="h-12 w-full gap-2 rounded-full text-[15px] font-semibold transition-transform active:scale-[0.98] disabled:opacity-80"
      >
        {printing ? (
          <Loader2 aria-hidden className="size-5 animate-spin" />
        ) : (
          <Printer aria-hidden className="size-5" />
        )}
        {t("PRINT_LABEL")}
      </Button>
    </div>
  )
}
