/**
 * @file components/store/product-listing/product-listing.tsx
 * @role Shared server-rendered product grid with empty state and pagination.
 * @inputs items, page, totalPages, basePath, query, emptyTitle, emptyDescription
 * @outputs Rendered JSX.
 *
 * Reused by /products, /explore and the search results page.
 */

import { getTranslations } from "next-intl/server"
import { ChevronLeftIcon, ChevronRightIcon, SearchIcon } from "lucide-react"

import { Link } from "@/i18n/navigation"
import type { LatestProductsItem } from "@/lib/actions/store/get-latest-products/types"
import { ProductCard } from "@/components/store/latest-products/product-card"
import { LATEST_PRODUCTS_GRID_CLASS } from "@/components/store/latest-products/latest-products-grid"

export interface ProductListingProps {
  items: LatestProductsItem[]
  page: number
  totalPages: number
  /** المسار الأساسي بدون أي معاملات، مثل "/products" */
  basePath: string
  /** معاملات إضافية تُحفظ أثناء التقليب بين الصفحات */
  query?: Record<string, string | undefined>
  emptyTitle?: string
  emptyDescription?: string
}

function buildPageHref(
  basePath: string,
  query: Record<string, string | undefined>,
  page: number
): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value) params.set(key, value)
  }
  if (page > 1) params.set("page", String(page))

  const search = params.toString()
  return search ? `${basePath}?${search}` : basePath
}

export async function ProductListing({
  items,
  page,
  totalPages,
  basePath,
  query = {},
  emptyTitle,
  emptyDescription,
}: ProductListingProps) {
  const t = await getTranslations("ProductListing")

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed px-6 py-16 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-muted/60 text-muted-foreground">
          <SearchIcon className="size-8 stroke-[1.5]" aria-hidden="true" />
        </span>
        <div className="space-y-1.5">
          <h2 className="text-lg font-semibold tracking-tight text-foreground">
            {emptyTitle ?? t("EMPTY_TITLE")}
          </h2>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">
            {emptyDescription ?? t("EMPTY_DESCRIPTION")}
          </p>
        </div>
        <Link
          href="/products"
          className="text-sm font-medium text-primary underline underline-offset-4"
        >
          {t("BROWSE_ALL")}
        </Link>
      </div>
    )
  }

  return (
    <div className="space-y-8">
      <ul className={LATEST_PRODUCTS_GRID_CLASS}>
        {items.map((product) => (
          <li key={product.id} className="min-w-0">
            <ProductCard product={product} />
          </li>
        ))}
      </ul>

      {totalPages > 1 && (
        <nav
          aria-label={t("PAGINATION_ARIA")}
          className="flex items-center justify-center gap-2"
        >
          {page > 1 ? (
            <Link
              href={buildPageHref(basePath, query, page - 1)}
              rel="prev"
              className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <ChevronLeftIcon
                className="size-4 rtl:rotate-180"
                aria-hidden="true"
              />
              {t("PREVIOUS")}
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium text-muted-foreground/50"
            >
              <ChevronLeftIcon
                className="size-4 rtl:rotate-180"
                aria-hidden="true"
              />
              {t("PREVIOUS")}
            </span>
          )}

          <span className="px-2 text-sm text-muted-foreground">
            {t("PAGE_OF", { page, totalPages })}
          </span>

          {page < totalPages ? (
            <Link
              href={buildPageHref(basePath, query, page + 1)}
              rel="next"
              className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              {t("NEXT")}
              <ChevronRightIcon
                className="size-4 rtl:rotate-180"
                aria-hidden="true"
              />
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="inline-flex items-center gap-1 rounded-full border px-4 py-2 text-sm font-medium text-muted-foreground/50"
            >
              {t("NEXT")}
              <ChevronRightIcon
                className="size-4 rtl:rotate-180"
                aria-hidden="true"
              />
            </span>
          )}
        </nav>
      )}
    </div>
  )
}
