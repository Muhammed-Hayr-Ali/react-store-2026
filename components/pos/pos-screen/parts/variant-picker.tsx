"use client"

import { useTranslations } from "next-intl"

import { lineKey, maxQuantity } from "../lib/cart"
import type { CartLine, Product, Variant } from "../lib/types"
import { useMoney } from "../lib/use-money"
import { usePricing } from "../lib/use-pricing"
import { PosModal } from "./pos-modal"

interface VariantPickerProps {
  product: Product | null
  lines: CartLine[]
  onPick: (product: Product, variant: Variant) => void
  onClose: () => void
}

/** Returns a readable label for a variant: attributes, then name, then index. */
export function useVariantLabel() {
  const t = useTranslations("POS")
  return (product: Product, variant: Variant): string =>
    variant.attributes.join(" · ") ||
    variant.name ||
    t("OPTION_N", { number: product.variants.indexOf(variant) + 1 })
}

export function VariantPicker({
  product,
  lines,
  onPick,
  onClose,
}: VariantPickerProps) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()
  const variantLabel = useVariantLabel()

  return (
    <PosModal
      open={product !== null}
      onClose={onClose}
      title={product?.name ?? t("CHOOSE_OPTION")}
      variant="dialog"
    >
      <ul className="divide-y overflow-y-auto">
        {product?.variants.map((variant) => {
          const quantity =
            lines.find((l) => l.key === lineKey(product.id, variant.id))
              ?.quantity ?? 0
          const limit = maxQuantity(product, variant)
          const full = limit !== null && quantity >= limit
          const { price } = resolvePrice(variant)
          return (
            <li key={variant.id}>
              <button
                type="button"
                disabled={full || price === null}
                onClick={() => onPick(product, variant)}
                className="flex min-h-14 w-full items-center justify-between gap-3 px-4 text-start hover:bg-muted focus-visible:bg-muted disabled:opacity-40"
              >
                <span className="min-w-0">
                  <bdi className="block truncate">
                    {variantLabel(product, variant)}
                  </bdi>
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
    </PosModal>
  )
}
