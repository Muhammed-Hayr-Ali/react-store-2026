/**
 * @file app/[locale]/(store)/search/page.tsx
 * @role Storefront search results. Reads `q` exactly as Next.js provides
 * @inputs searchParams
 * @outputs Rendered JSX.
 *
 * it (already decoded) and never calls `decodeURIComponent` — doing so used to
 * throw `URIError` for queries such as "50%".
 */

import type { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { SearchIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { parsePageParam } from "@/lib/utils"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"

import { searchProducts } from "@/lib/actions/store"
import { SearchProductList } from "@/components/store/search/search-product-list"

interface SearchPageProps {
  searchParams: Promise<{ q?: string | string[]; page?: string | string[] }>
}

function readQuery(value: string | string[] | undefined): string {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === "string" ? raw.trim() : ""
}

export async function generateMetadata({
  searchParams,
}: SearchPageProps): Promise<Metadata> {
  const { q } = await searchParams
  const t = await getTranslations("Search")

  const searchQuery = readQuery(q)
  const title = searchQuery ? t("resultsFor", { searchQuery }) : t("title")

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: title,
    description: t("description"),
    path: "/search",
    noindex: !searchQuery, // منع أرشفة صفحات البحث
  })
}

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const params = await searchParams
  const searchQuery = readQuery(params.q)
  const t = await getTranslations("Search")

  if (!searchQuery) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center px-4 md:px-6 lg:px-8">
        <Empty className="w-full max-w-md rounded-2xl border border-dashed p-8 text-center">
          <EmptyHeader className="flex flex-col items-center">
            <EmptyMedia
              variant="icon"
              className="mb-4 flex size-16 items-center justify-center rounded-full bg-muted/60 text-muted-foreground"
            >
              <SearchIcon className="size-8 stroke-[1.5]" aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-lg font-semibold tracking-tight text-foreground">
              {t("emptyTitle")}
            </EmptyTitle>
            <EmptyDescription className="mt-1.5 max-w-xs text-sm text-muted-foreground">
              {t("emptyDescription")}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  const currentPage = parsePageParam(params.page)
  const result = await searchProducts({
    query: searchQuery,
    page: currentPage,
  })

  const listingT = await getTranslations("ProductListing")

  return (
    <div className="space-y-6">
      <header className="space-y-1.5">
        <h1 className="text-2xl font-semibold text-foreground sm:text-4xl ltr:tracking-tight">
          {t("resultsFor", { searchQuery })}
        </h1>
        {result.success && (
          <p className="text-sm text-muted-foreground sm:text-base">
            {listingT("RESULTS_COUNT", { count: result.data.total })}
          </p>
        )}
      </header>

      {result.success ? (
        <SearchProductList
          items={result.data.items}
          page={result.data.page}
          totalPages={result.data.totalPages}
          basePath="/search"
          query={{ q: searchQuery }}
          emptyTitle={t("noResultsTitle", { searchQuery })}
          emptyDescription={t("noResultsDescription")}
        />
      ) : (
        <SearchProductList
          items={[]}
          page={1}
          totalPages={1}
          basePath="/search"
          query={{ q: searchQuery }}
          emptyTitle={listingT("ERROR_TITLE")}
          emptyDescription={listingT("ERROR_DESCRIPTION")}
        />
      )}
    </div>
  )
}
