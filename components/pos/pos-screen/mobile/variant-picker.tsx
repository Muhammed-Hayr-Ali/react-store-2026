"use client"

import { useTranslations } from "next-intl"

import { useMoney } from "../shared/hooks"
import type { CartLine, Product, Variant } from "../shared/logic"
import { useVariantOptions } from "../shared/use-variant-options"
import { MobileModal } from "./modal"

interface MobileVariantPickerProps {
  product: Product | null
  lines: CartLine[]
  onPick: (product: Product, variant: Variant) => void
  onClose: () => void
}

export function MobileVariantPicker({
  product,
  lines,
  onPick,
  onClose,
}: MobileVariantPickerProps) {
  const t = useTranslations("POS")
  const money = useMoney()
  const options = useVariantOptions(product, lines)

  return (
    <MobileModal
      open={product !== null}
      onClose={onClose}
      title={product?.name ?? t("CHOOSE_OPTION")}
      variant="dialog"
    >
      <ul className="divide-y divide-border/60 overflow-y-auto">
        {options.map(({ variant, label, quantity, full, price }) => {
          return (
            <li key={variant.id}>
              <button
                type="button"
                disabled={full || price === null}
                onClick={() => product && onPick(product, variant)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start hover:bg-muted/50 focus-visible:bg-muted disabled:opacity-40"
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
              </button>
            </li>
          )
        })}
      </ul>
    </MobileModal>
  )
}
