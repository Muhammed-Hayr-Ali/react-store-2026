/**
 * @file app/[locale]/(store)/category/[slug]/page.tsx
 * @type Server Component
 * @description صفحة التصنيف: تقرأ slug واللغة ورقم الصفحة، وتولّد الميتا داتا، وتعرض مكوّن المنتجات.
 */

import type { Metadata } from "next"
import {
  CategorySlugProducts,
  getCategoryBySlug,
} from "@/components/store/category-slug-products/category-slug-products"

interface PageProps {
  params: Promise<{ slug: string; locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug, locale } = await params
  const category = await getCategoryBySlug(slug).catch(() => null)
  if (!category) return {}

  const isArabic = locale === "ar"

  return {
    title: (isArabic && category.name_ar) || category.name,
    description:
      (isArabic && category.description_ar) ||
      category.description ||
      undefined,
  }
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const { slug, locale } = await params
  const { page } = await searchParams

  // أي قيمة غير صالحة تعيدنا للصفحة الأولى
  const parsed = Number(page)
  const currentPage =
    Number.isInteger(parsed) && parsed > 0 && parsed <= 1000 ? parsed : 1

  return (
    <CategorySlugProducts slug={slug} locale={locale} page={currentPage} />
  )
}
