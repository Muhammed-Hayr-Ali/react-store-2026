import { getTranslations } from "next-intl/server"
import { TagsIcon } from "lucide-react"

import { CategoriesTable } from "@/components/dashboard/categories/categories-table"
import { getCategoriesPageData } from "@/lib/actions/categories/queries/get-categories-page-data"
import { getCategoriesSummary } from "@/lib/actions/categories/queries/get-categories-summary"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "CategoriesManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.MANAGE_CATEGORIES)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "CategoriesManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const [pageDataResult, summaryResult] = await Promise.all([
    getCategoriesPageData(),
    getCategoriesSummary(),
  ])
  if (!pageDataResult.success) {
    throw new Error(
      errorT(getActionErrorKey(pageDataResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  if (!summaryResult.success) {
    throw new Error(
      errorT(getActionErrorKey(summaryResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const { categories, categoryImages, isMobile } = pageDataResult.data
  const { total, active, inactive } = summaryResult.data
  const hasSummary = total > 0 || active > 0 || inactive > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <TagsIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>

          {hasSummary ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
              <span>
                <span className="font-semibold text-foreground">
                  {total.toLocaleString(locale)}
                </span>{" "}
                {t("TOTAL_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {active.toLocaleString(locale)}
                </span>{" "}
                {t("ACTIVE_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {inactive.toLocaleString(locale)}
                </span>{" "}
                {t("INACTIVE_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <CategoriesTable
        initialCategories={categories}
        categoryImages={categoryImages}
        initialIsMobile={isMobile}
      />
    </div>
  )
}