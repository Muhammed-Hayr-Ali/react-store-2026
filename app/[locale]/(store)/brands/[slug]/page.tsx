/**
 * @file app/[locale]/(store)/brands/[slug]/page.tsx
 * @type Server Component
 * @description صفحة البراند: تجلب التصنيف حسب slug واللغة، وتولّد الميتا داتا، وتقرأ طريقة العرض من الكوكيز.
 */

import { cache } from "react"
import { notFound } from "next/navigation"
import { cookies } from "next/headers"
import { APP_CONFIG, COOKIES_KEYS, PRODUCT_MODE } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getCategoryByFilter } from "@/lib/actions/store/queries/get_category_by_filter"
import { CategoryProducts } from "@/components/store/product-grid/category-products"

interface PageProps {
  params: Promise<{ slug: string; locale: string }>
}

// دالة مشتركة بين الميتا داتا والصفحة: جلب التصنيف وترجمته
const getLocalizedCategory = cache(async (slug: string, locale: string) => {
  const result = await getCategoryByFilter({ categorySlug: slug })
  if (!result.success || !result.data) return null

  const category = result.data
  const isArabic = locale === "ar"

  return {
    id: category.id,
    // استخدام Fallback (إذا لم تتوفر الترجمة العربية، يعرض النص الأصلي)
    name: (isArabic && category.name_ar) || category.name,
    description:
      (isArabic && category.description_ar) ||
      category.description ||
      (isArabic ? "الوصف غير متوفر" : "Description not available"),
  }
})

export async function generateMetadata({ params }: PageProps) {
  const { slug, locale } = await params
  const category = await getLocalizedCategory(slug, locale)

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: category?.name ?? "unknown",
    description: category?.description ?? "unknown",
  })
}

export default async function Page({ params }: PageProps) {
  const { slug, locale } = await params
  const category = await getLocalizedCategory(slug, locale)

  if (!category) notFound()

  // طريقة العرض المحفوظة في الكوكيز
  const cookieStore = await cookies()
  const viewMode =
    cookieStore.get(COOKIES_KEYS.PRODUCT_MODE)?.value === PRODUCT_MODE.LIST
      ? PRODUCT_MODE.LIST
      : PRODUCT_MODE.GRID

  return (
    <CategoryProducts
      categoryId={category.id}
      name={category.name}
      description={category.description}
      viewMode={viewMode}
    />
  )
}
