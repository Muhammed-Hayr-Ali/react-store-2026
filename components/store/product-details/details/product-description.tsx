/**
 * @file components/store/product-details/details/product-description.tsx
 * @description Static product description section.
 */

import { useTranslations } from "next-intl"

interface ProductDescriptionProps {
  description: string
}

export function ProductDescription({ description }: ProductDescriptionProps) {
  const t = useTranslations("ProductDetails")

  return (
    <section className="border-t border-border/60 pt-4">
      <h2 className="text-sm font-semibold text-foreground">
        {t("DESCRIPTION")}
      </h2>
      <p
        dir="auto"
        className="pt-3 text-sm leading-7 whitespace-pre-line text-muted-foreground"
      >
        {description}
      </p>
    </section>
  )
}