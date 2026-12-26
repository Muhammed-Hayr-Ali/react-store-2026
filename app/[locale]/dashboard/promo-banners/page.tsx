import { getTranslations } from "next-intl/server"
import { headers } from "next/headers"
import { notFound } from "next/navigation"
import { MegaphoneIcon } from "lucide-react"

import { PromoBannersTable } from "@/components/dashboard/promo-banners/promo-banners-table"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { getAdminPromoBannersList } from "@/lib/actions/promo-banners"
import { getPromoBannersSummary } from "@/lib/actions/promo-banners/queries/get-promo-banners-summary"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "PromoBannersManagement",
  })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_PROMO_BANNERS_DASHBOARD)
  if (!canView) notFound()

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "PromoBannersManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const [listResult, summaryResult] = await Promise.all([
    getAdminPromoBannersList(),
    getPromoBannersSummary(),
  ])

  if (!listResult.success) {
    throw new Error(errorT(getActionErrorKey(listResult.error)))
  }

  if (!summaryResult.success) {
    throw new Error(errorT(getActionErrorKey(summaryResult.error)))
  }

  const headersList = await headers()
  const userAgent = headersList.get("user-agent") || ""
  const initialIsMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      userAgent
    )

  const { total, active, scheduled, expired, inactive } = summaryResult.data
  const hasSummary =
    total > 0 || active > 0 || scheduled > 0 || expired > 0 || inactive > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <MegaphoneIcon className="size-4 text-foreground" />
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
                {t("FILTER_ALL")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {active.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_ACTIVE")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {scheduled.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_SCHEDULED")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {expired.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_EXPIRED")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-destructive">
                  {inactive.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_INACTIVE")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </header>

      <PromoBannersTable
        initialBanners={listResult.data}
        initialIsMobile={initialIsMobile}
      />
    </div>
  )
}
