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
import { APP_ROUTES } from "@/lib/config/app-routes"

export async function LatestProductsSection() {
  const result = await getLatestProducts({
    limit: LATEST_PRODUCTS_LIMIT,
    excludeFeatured: true,
  })

  if (!result.success || !result.data?.length) return null

  const t = await getTranslations("LatestProducts")

  return (
    <section aria-labelledby="latest-products-title" className="space-y-6">
      <header className="flex justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
            {t("SECTION_TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {t("SECTION_DESCRIPTION")}
          </p>
        </div>

        <Link
          href={APP_ROUTES.PRODUCTS}
          className="group inline-flex shrink-0 items-center gap-1 text-sm"
        >
          <span>{t("VIEW_ALL_BUTTON")}</span>
          <ChevronRightIcon
            aria-hidden="true"
            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
          />
        </Link>
      </header>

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
