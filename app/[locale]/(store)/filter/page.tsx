/**
 * @file app/[locale]/(store)/filter/page.tsx
 * @role صفحة الفلترة المخصصة للمنتجات: تقرأ اللغة ومعاملات الفلترة من URL، وتولّد الميتا داتا، وتعرض مكوّن الفلترة.
 * @inputs params, searchParams
 * @outputs Rendered JSX.
 */
import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { FilterCatalogView } from "@/components/store/filter/filter-view"
import {
  getFilteredProducts,
} from "@/lib/actions/store/filter"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"
import { parseFilterSearchParams, RawFilterSearchParams } from "@/lib/actions/store/filter/params"

interface PageProps {
  params: Promise<{ locale: string }>
  searchParams: Promise<RawFilterSearchParams>
}

export async function generateMetadata({
  params,
  searchParams,
}: PageProps): Promise<Metadata> {
  const { locale } = await params
  const resolvedSearchParams = await searchParams
  const filters = parseFilterSearchParams(resolvedSearchParams)
  const t = await getTranslations({ locale, namespace: "FilterPage" })

  const isArabic = locale.startsWith("ar")
  const contextLabel =
    filters.q || filters.categorySlug || filters.brandSlug || ""

  const title = contextLabel
    ? isArabic
      ? `${t("META_TITLE")} — ${contextLabel}`
      : `${t("META_TITLE")} — ${contextLabel}`
    : t("META_TITLE")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title,
    description: t("META_DESCRIPTION"),
    path: `/${locale}/filter`,
  })
}

export default async function FilterPage({
  params,
  searchParams,
}: PageProps) {
  const { locale } = await params
  const resolvedSearchParams = await searchParams
  const parsedInput = parseFilterSearchParams(resolvedSearchParams)

  const result = await getFilteredProducts(parsedInput)

  return (
    <FilterCatalogView
      locale={locale}
      initialInput={parsedInput}
      result={result}
    />
  )
}