"use client"

import { useTranslations } from "next-intl"

import type { Product, Variant } from "./logic"

function extractAttributes(attributes: Variant["attributes"]): string[] {
  if (Array.isArray(attributes)) {
    return attributes.filter((v): v is string => typeof v === "string" && v.length > 0)
  }
  if (typeof attributes === "object" && attributes !== null) {
    return Object.values(attributes).filter(
      (v): v is string => typeof v === "string" && v.length > 0
    )
  }
  return []
}

/** Returns a readable label for a variant: attributes, then name, then index. */
export function useVariantLabel() {
  const t = useTranslations("POS")
  return (product: Product, variant: Variant): string =>
    extractAttributes(variant.attributes).join(" · ") ||
    variant.name ||
    t("OPTION_N", { number: product.product_variants.indexOf(variant) + 1 })
}