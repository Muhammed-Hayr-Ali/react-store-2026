/**
 * @file app/[locale]/(store)/categories/[slug]/page.tsx
 * @role صفحة "عرض الكل": تقرأ slug واللغة ورقم الصفحة، وتولّد الميتا داتا، وتعرض مكوّن المنتجات.
 * @inputs params, searchParams
 * @outputs Rendered JSX.
 */

import type { Metadata } from "next"
import { CategoryProducts } from "@/components/store/category-products/category-products"
import { getCategoryBySlug } from "@/lib/actions/store/queries/get_category_by_slug"

interface PageProps {
  params: Promise<{ slug: string; locale: string }>
  searchParams: Promise<{ page?: string | string[] }>
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const { slug, locale } = await params
  const result = await getCategoryBySlug(slug)
  if (!result.success || !result.data) return {}

  const category = result.data

  const isArabic = locale === "ar"

  return {
    title: (isArabic && category.name_ar) || category.name,
    description:
      (isArabic && category.description_ar) ||
      category.description ||
      undefined,
  }
}

export default async function CategoriesPage({
  params,
  searchParams,
}: PageProps) {
  const { slug, locale } = await params
  const { page } = await searchParams

  // أي قيمة غير صالحة تعيدنا للصفحة الأولى
  const parsed = Number(page)
  const currentPage =
    Number.isInteger(parsed) && parsed > 0 && parsed <= 1000 ? parsed : 1

  return <CategoryProducts slug={slug} locale={locale} page={currentPage} />
}
