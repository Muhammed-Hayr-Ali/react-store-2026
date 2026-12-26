import { headers } from "next/headers"
import { PackageIcon } from "lucide-react"

import { getAdminProductsList } from "@/lib/actions/products/queries/get-admin-products-list"
import { getAdminProductsSummary } from "@/lib/actions/products/queries/get-admin-products-summary"
import type { AdminProductSummary } from "@/lib/actions/products"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { DataTable } from "@/components/dashboard/product/products-table"
import { getTranslations } from "next-intl/server"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "ProductsManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("PAGE_TITLE"),
    description: t("PAGE_DESCRIPTION"),
  })
}

export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const canView = await hasPermission(PERMISSIONS.MANAGE_PRODUCTS)

  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })
  const t = await getTranslations({ locale, namespace: "ProductsManagement" })

  const headersList = await headers()
  const userAgent = headersList.get("user-agent") || ""
  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      userAgent
    )

  const [result, summaryResult] = await Promise.all([
    getAdminProductsList(),
    getAdminProductsSummary(),
  ])
  if (!result.success) {
    console.error("[products page] Failed to load products", {
      error: result.error,
      fieldErrors: result.fieldErrors,
    })
    throw new Error(errorT(getActionErrorKey(result.error)))
  }

  if (!summaryResult.success) {
    console.error("[products page] Failed to load product summary", {
      error: summaryResult.error,
      fieldErrors: summaryResult.fieldErrors,
    })
    throw new Error(errorT(getActionErrorKey(summaryResult.error)))
  }

  const products: AdminProductSummary[] = result.data
  const { active, expiringSoon, lowStock } = summaryResult.data
  const hasSummary = active > 0 || expiringSoon > 0 || lowStock > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <PackageIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>

          {hasSummary ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {active.toLocaleString(locale)}
                </span>{" "}
                {t("ACTIVE_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-orange-600 dark:text-orange-400">
                  {expiringSoon.toLocaleString(locale)}
                </span>{" "}
                {t("EXPIRING_SOON_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {lowStock.toLocaleString(locale)}
                </span>{" "}
                {t("LOW_STOCK_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <DataTable data={products} initialIsMobile={isMobile} />
    </div>
  )
}