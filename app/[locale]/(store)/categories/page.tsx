/**
 * @file app/[locale]/(store)/categories/page.tsx
 * @role Lists every active store category (backing the header link).
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getAllCategories } from "@/lib/actions/store"
import { CategoryCard } from "@/components/store/shop-by-category-slider/category-card"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("CategoriesIndex")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/categories",
  })
}

export default async function CategoriesPage() {
  const locale = await getLocale()
  const isRtl = locale.startsWith("ar")
  const t = await getTranslations("CategoriesIndex")

  const result = await getAllCategories()
  const categories = result.success
    ? result.data.categoriesWithSubcategories
    : []

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-foreground sm:text-4xl ltr:tracking-tight">
          {t("PAGE_TITLE")}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          {t("PAGE_DESCRIPTION")}
        </p>
      </header>

      {categories.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          {t("EMPTY")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {categories.map((category) => (
            <li key={category.id} className="min-w-0">
              <CategoryCard category={category} isRtl={isRtl} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
