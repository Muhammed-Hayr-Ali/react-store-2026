import { getTranslations } from "next-intl/server"
import { TagsIcon } from "lucide-react"
import { getBrandsPageData, getBrandsSummary } from "@/lib/actions/brands"
import { getBrandsActionError } from "@/lib/actions/brands/errors"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"
import { BrandsTable } from "@/components/dashboard/brands/brands-table"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "BrandsManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.MANAGE_BRANDS)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const errorT = await getTranslations({
    locale,
    namespace: "BrandsManagement.errors",
  })
  const t = await getTranslations({ locale, namespace: "BrandsManagement" })

  const [pageDataResult, summaryResult] = await Promise.all([
    getBrandsPageData(),
    getBrandsSummary(),
  ])

  if (!pageDataResult.success) {
    throw new Error(errorT(getBrandsActionError(pageDataResult.error)))
  }

  if (!summaryResult.success) {
    throw new Error(errorT(getBrandsActionError(summaryResult.error)))
  }

  const { brands, brandImages, isMobile } = pageDataResult.data
  const { total, active, inactive } = summaryResult.data
  const hasSummary = total > 0 || active > 0 || inactive > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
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
      </header>

      <BrandsTable
        initialBrands={brands}
        brandImages={brandImages}
        initialIsMobile={isMobile}
      />
    </div>
  )
}
