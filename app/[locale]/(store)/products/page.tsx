/**
 * @file app/[locale]/(store)/products/page.tsx
 * @description Full storefront catalogue with pagination.
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { parsePageParam } from "@/lib/utils"
import { getStorefrontProducts } from "@/lib/actions/store/storefront-products/get-storefront-products"
import { ProductListing } from "@/components/store/product-listing/product-listing"

interface ProductsPageProps {
  searchParams: Promise<{ page?: string | string[] }>
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ProductListing")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    path: "/products",
  })
}

export default async function ProductsPage({ searchParams }: ProductsPageProps) {
  const { page } = await searchParams
  const currentPage = parsePageParam(page)

  const t = await getTranslations("ProductListing")
  const result = await getStorefrontProducts({ page: currentPage })

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-foreground sm:text-4xl ltr:tracking-tight">
          {t("PAGE_TITLE")}
        </h1>
        <p className="text-sm text-muted-foreground sm:text-base">
          {t("PAGE_DESCRIPTION")}
        </p>
      </header>

      {result.success ? (
        <ProductListing
          items={result.data.items}
          page={result.data.page}
          totalPages={result.data.totalPages}
          basePath="/products"
        />
      ) : (
        <ProductListing
          items={[]}
          page={1}
          totalPages={1}
          basePath="/products"
          emptyTitle={t("ERROR_TITLE")}
          emptyDescription={t("ERROR_DESCRIPTION")}
        />
      )}
    </div>
  )
}
