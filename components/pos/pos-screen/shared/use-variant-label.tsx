"use client"

import { useTranslations } from "next-intl"

import type { Product, Variant } from "./logic"

/** Returns a readable label for a variant: attributes, then name, then index. */
export function useVariantLabel() {
  const t = useTranslations("POS")
  return (product: Product, variant: Variant): string =>
    variant.attributes.join(" · ") ||
    variant.name ||
    t("OPTION_N", { number: product.variants.indexOf(variant) + 1 })
}
