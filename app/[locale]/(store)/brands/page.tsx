/**
 * @file app/[locale]/(store)/brands/page.tsx
 * @role Lists every active store brand (backing the header link).
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getAllBrands } from "@/lib/actions/store/get-all-brands/get-all-brands"
import { BrandCard } from "@/components/store/shop-by-brands/brand-card"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("BrandsIndex")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/brands",
  })
}

export default async function BrandsPage() {
  const locale = await getLocale()
  const isRtl = locale.startsWith("ar")
  const t = await getTranslations("BrandsIndex")

  const result = await getAllBrands()
  const brands = result.success ? result.data.brands : []

  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
          {t("PAGE_TITLE")}
        </h1>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {t("PAGE_DESCRIPTION")}
        </p>
      </header>

      {brands.length === 0 ? (
        <p className="rounded-2xl border border-dashed px-6 py-16 text-center text-sm text-muted-foreground">
          {t("EMPTY")}
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
          {brands.map((brand) => (
            <li key={brand.id} className="min-w-0">
              <BrandCard brand={brand} isRtl={isRtl} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
