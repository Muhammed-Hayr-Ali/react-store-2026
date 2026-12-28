"use client"

import { useLocale, useTranslations } from "next-intl"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Button } from "@/components/ui/button"

import { useMoney } from "../shared/hooks"
import type { CartLine, Product, Variant } from "../shared/logic"
import { useVariantOptions } from "../shared/use-variant-options"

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
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const money = useMoney()
  const options = useVariantOptions(product, lines)

  return (
    <BottomSheet
      open={product !== null}
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <BottomSheetContent dir={dir} aria-describedby={undefined}>
        <BottomSheetHeader className="pt-0">
          <BottomSheetTitle className="w-full truncate">
            {product?.name ?? t("CHOOSE_OPTION")}
          </BottomSheetTitle>
        </BottomSheetHeader>
        <BottomSheetBody className="overflow-y-auto px-2 pt-0">
          <ul className="divide-y divide-border/60">
            {options.map(({ variant, label, quantity, full, price }) => (
              <li key={variant.id}>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={full || price === null}
                  onClick={() => product && onPick(product, variant)}
                  className="h-auto min-h-14 w-full justify-between gap-3 rounded-2xl px-3 text-start font-normal whitespace-normal"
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
            ))}
          </ul>
        </BottomSheetBody>
      </BottomSheetContent>
    </BottomSheet>
  )
}
