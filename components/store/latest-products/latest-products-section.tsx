/**
 * @file components/store/latest-products/latest-products-section.tsx
 * @role Server component displaying the newest store products in a responsive grid.
 * @inputs viewAllHref
 * @outputs Rendered JSX.
 */

import { getTranslations } from "next-intl/server"
import { ChevronRightIcon } from "lucide-react"

import { Link } from "@/i18n/navigation"
import { ProductCard } from "@/components/store/latest-products/product-card"
import {
  LATEST_PRODUCTS_GRID_CLASS,
  LATEST_PRODUCTS_LIMIT,
} from "./latest-products-grid"
import { getLatestProducts } from "@/lib/actions/store/get-latest-products/get-latest-products"

interface LatestProductsSectionProps {
  /** رابط صفحة كل المنتجات. لا يظهر زر "عرض الكل" دون تمريره */
  viewAllHref?: string
}

export async function LatestProductsSection({
  viewAllHref,
}: LatestProductsSectionProps) {
  // المنتجات المميّزة لها سلايدر خاص في الصفحة الرئيسية، لذا نستثنيها هنا
  // بشكل صريح بدل أن يكون الاستثناء سلوكاً افتراضياً مخفياً في الاستعلام.
  const result = await getLatestProducts({
    limit: LATEST_PRODUCTS_LIMIT,
    excludeFeatured: true,
  })

  if (!result.success || !result.data?.length) return null

  const t = await getTranslations("LatestProducts")

  return (
    <section
      aria-labelledby="latest-products-title"
      className="space-y-6 sm:space-y-10"
    >
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="space-y-1.5 sm:space-y-2">
          {/* تقارب الأحرف للإنجليزية فقط: يفسد اتصال الحروف العربية */}
          <h2
            id="latest-products-title"
            className="text-2xl font-semibold text-foreground sm:text-4xl ltr:tracking-tight"
          >
            {t("SECTION_TITLE")}
          </h2>
          <p className="text-sm text-muted-foreground sm:text-base">
            {t("SECTION_DESCRIPTION")}
          </p>
        </div>

        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="group inline-flex shrink-0 items-center gap-0.5 rounded-sm text-sm text-primary outline-none hover:underline hover:underline-offset-4 focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
          >
            {t("VIEW_ALL_BUTTON")}
            <ChevronRightIcon
              aria-hidden="true"
              className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
            />
          </Link>
        )}
      </div>

      <ul className={LATEST_PRODUCTS_GRID_CLASS}>
        {result.data.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>
    </section>
  )
}
