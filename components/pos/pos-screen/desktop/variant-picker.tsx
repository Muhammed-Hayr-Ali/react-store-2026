"use client"

import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { useMoney } from "../shared/hooks"
import type { CartLine, Product, Variant } from "../shared/logic"
import { useVariantOptions } from "../shared/use-variant-options"
import { DesktopDialog } from "./dialog"

interface DesktopVariantPickerProps {
  product: Product | null
  lines: CartLine[]
  onPick: (product: Product, variant: Variant) => void
  onClose: () => void
}

export function DesktopVariantPicker({
  product,
  lines,
  onPick,
  onClose,
}: DesktopVariantPickerProps) {
  const t = useTranslations("POS")
  const money = useMoney()
  const options = useVariantOptions(product, lines)

  return (
    <DesktopDialog
      open={product !== null}
      onClose={onClose}
      title={product?.name ?? t("CHOOSE_OPTION")}
    >
      <ul className="divide-y divide-border/60 overflow-y-auto">
        {options.map(({ variant, label, quantity, full, price }) => {
          return (
            <li key={variant.id}>
              <Button
                type="button"
                variant="ghost"
                disabled={full || price === null}
                onClick={() => product && onPick(product, variant)}
                className="h-auto min-h-14 w-full justify-between gap-3 rounded-none px-4 text-start font-normal whitespace-normal"
              >
                <span className="min-w-0">
                  <bdi className="block truncate">{label}</bdi>
                  {quantity > 0 && (
                    <span className="block text-xs text-muted-foreground">
                      {t("IN_ORDER", { count: quantity })}
                    </span>
                  )}
                </span>
                <bdi className="shrink-0 font-semibold tabular-nums">
                  {money(price)}
                </bdi>
              </Button>
            </li>
          )
        })}
      </ul>
    </DesktopDialog>
  )
}
