/**
 * @file components/product-details/details/product-category-brand.tsx
 * @role Apple-inspired minimalist interactive display of product category and brand links with robust fallback to English names if Arabic name is missing.
 * @inputs slug, category, brand
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import Link from "next/link"
 import { Button } from "@/components/ui/button"
import { PenLineIcon } from "lucide-react"
import { Can } from "@/components/shared/can"
import { PERMISSIONS } from "@/lib/actions/role"
import { useLocale, useTranslations } from "next-intl"
import { APP_ROUTES } from "@/lib/config/app-routes"
 import { BrandDetail, CategoryDetail } from "@/lib/actions/store/product-details/types"

interface ProductCategoryBrandProps {
  slug: string
  category?: CategoryDetail | null
  brand?: BrandDetail | null
}

export function ProductCategoryBrand({
  slug,
  category,
  brand,
}: ProductCategoryBrandProps) {
  const locale = useLocale()
  const t = useTranslations("ProductDetails")

  const categoryName = category
    ? locale === "ar"
      ? category.name_ar || category.name
      : category.name
    : null

  const brandName = brand
    ? locale === "ar"
      ? brand.name_ar || brand.name
      : brand.name
    : null

  return (
    <div className="flex min-h-8 items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground/80">
        {/* رابط التصنيف */}
        {category && categoryName && (
          <Link
            href={`${APP_ROUTES.CATEGORIES}/${category.slug}`}
            className="tracking-wide uppercase underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            {categoryName}
          </Link>
        )}

        {categoryName && brandName && (
          <span className="size-1 rounded-full bg-muted-foreground/40" />
        )}

        {/* رابط العلامة التجارية */}
        {brand && brandName && (
          <Link
            href={`/brands/${brand.slug}`}
            className="font-semibold tracking-wide text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            {brandName}
          </Link>
        )}
      </div>
      <Can permission={PERMISSIONS.UPDATE_PRODUCT}>
        <Button
          size="icon-sm"
          className="rounded-full bg-foreground shadow-none"
          asChild
        >
          <Link
            aria-label={t("EDIT_PRODUCT")}
            href={`/dashboard/products/${slug}/edit`}
          >
            <PenLineIcon className="text-background" />
          </Link>
        </Button>
      </Can>
    </div>
  )
}
