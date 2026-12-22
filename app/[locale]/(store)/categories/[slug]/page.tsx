/**
 * @file app/[locale]/(store)/categories/[slug]/page.tsx
 * @role صفحة "عرض الكل" للتصنيف: تقرأ slug واللغة ورقم الصفحة، وتولّد الميتا داتا، وتعرض مكوّن المنتجات.
 * @inputs params, searchParams
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { CategoryCatalog } from "@/components/store/category-catalog/category-catalog"
import { getCategoryCatalog } from "@/lib/actions/store/category-catalog"
import { createMetadata } from "@/lib/config/metadata_generator"
import { APP_CONFIG } from "@/lib/config/app_config"

interface PageProps {
  params: Promise<{ slug: string; locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, locale } = await params
  const result = await getCategoryCatalog(slug)
  if (!result.success || !result.data.category) return {}

  const category = result.data.category
  const isArabic = locale.startsWith("ar")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: (isArabic && category.name_ar) || category.name,
    description:
      (isArabic && category.description_ar) ||
      category.description ||
      undefined,
  })
}

export default async function CategorySlugPage({
  params,
  searchParams,
}: PageProps) {
  const { slug, locale } = await params
  const { page } = await searchParams

  const rawPage = Array.isArray(page) ? page[0] : page
  const parsed = Number(rawPage)
  const currentPage =
    Number.isInteger(parsed) && parsed > 0 && parsed <= 1000 ? parsed : 1

  return <CategoryCatalog slug={slug} locale={locale} page={currentPage} />
}
