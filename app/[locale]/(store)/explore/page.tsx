/**
 * @file app/[locale]/(store)/explore/page.tsx
 * @role Curated collections (newest / featured / offers) with pagination.
 * @inputs searchParams, page, sort, featured, offers
 * @outputs Rendered JSX.
 *
 * Backs the header links `/explore?sort=newest`, `?featured=true`, `?offers=true`.
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { parsePageParam } from "@/lib/utils"
import { getStorefrontProducts } from "@/lib/actions/store"
import { ProductListing } from "@/components/store/product-listing/product-listing"
import type { ProductSort } from "@/lib/actions/store/storefront-products/schemas"

interface ExplorePageProps {
  searchParams: Promise<{
    page?: string | string[]
    sort?: string | string[]
    featured?: string | string[]
    offers?: string | string[]
  }>
}

const SORT_VALUES: ProductSort[] = ["newest", "price_asc", "price_desc"]

function firstValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ProductListing")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_EXPLORE_TITLE"),
    description: t("META_EXPLORE_DESCRIPTION"),
    path: "/explore",
  })
}

export default async function ExplorePage({ searchParams }: ExplorePageProps) {
  const params = await searchParams
  const currentPage = parsePageParam(params.page)

  const rawSort = firstValue(params.sort)
  const sort: ProductSort = SORT_VALUES.includes(rawSort as ProductSort)
    ? (rawSort as ProductSort)
    : "newest"

  const featuredOnly = firstValue(params.featured) === "true"
  const onSaleOnly = firstValue(params.offers) === "true"

  const t = await getTranslations("ProductListing")
  const result = await getStorefrontProducts({
    page: currentPage,
    sort,
    featuredOnly,
    onSaleOnly,
  })

  // نُبقي المعاملات الفعّالة فقط حتى تظل روابط التقليب نظيفة
  const query: Record<string, string | undefined> = {
    sort: sort !== "newest" ? sort : undefined,
    featured: featuredOnly ? "true" : undefined,
    offers: onSaleOnly ? "true" : undefined,
  }

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-foreground sm:text-4xl ltr:tracking-tight">
          {t("EXPLORE_TITLE")}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          {t("EXPLORE_DESCRIPTION")}
        </p>
      </header>

      {result.success ? (
        <ProductListing
          items={result.data.items}
          page={result.data.page}
          totalPages={result.data.totalPages}
          basePath="/explore"
          query={query}
        />
      ) : (
        <ProductListing
          items={[]}
          page={1}
          totalPages={1}
          basePath="/explore"
          emptyTitle={t("ERROR_TITLE")}
          emptyDescription={t("ERROR_DESCRIPTION")}
        />
      )}
    </div>
  )
}
