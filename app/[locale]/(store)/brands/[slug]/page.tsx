/**
 * @file app/[locale]/(store)/brands/[slug]/page.tsx
 * @role صفحة "عرض الكل" للعلامة التجارية: تقرأ slug واللغة ورقم الصفحة، وتولّد الميتا داتا، وتعرض مكوّن المنتجات.
 * @inputs params, searchParams
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { BrandCatalog } from "@/components/store/brand-catalog/brand-catalog"
import { getBrandCatalog } from "@/lib/actions/store/brand-catalog"
import { createMetadata } from "@/lib/config/metadata_generator";
import { APP_CONFIG } from "@/lib/config/app_config";

interface PageProps {
  params: Promise<{ slug: string; locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, locale } = await params
  const result = await getBrandCatalog(slug)
  if (!result.success || !result.data.brand) return {}

  const brand = result.data.brand
  const isArabic = locale.startsWith("ar")



  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title:  (isArabic && brand.name_ar) || brand.name,
    description:  (isArabic && brand.description_ar) || brand.description || undefined,
  })
}

export default async function BrandSlugPage({
  params,
  searchParams,
}: PageProps) {
  const { slug, locale } = await params
  const { page } = await searchParams

  const rawPage = Array.isArray(page) ? page[0] : page
  const parsed = Number(rawPage)
  const currentPage =
    Number.isInteger(parsed) && parsed > 0 && parsed <= 1000 ? parsed : 1

  return <BrandCatalog slug={slug} locale={locale} page={currentPage} />
}
