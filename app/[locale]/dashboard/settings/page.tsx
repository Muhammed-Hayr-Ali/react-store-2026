import { getTranslations } from "next-intl/server"
import { SettingsIcon } from "lucide-react"
import { notFound } from "next/navigation"

import { SettingsTable } from "@/components/dashboard/settings/settings-table"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getStoreSettingsRows } from "@/lib/actions/settings/queries/get-settings_by_key"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "SettingsManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_SETTINGS_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const [t, errorT, rowsResult, canManage, canExport, canImport] =
    await Promise.all([
      getTranslations({ locale, namespace: "SettingsManagement" }),
      getTranslations({ locale, namespace: "ActionErrors" }),
      getStoreSettingsRows(),
      hasPermission(PERMISSIONS.MANAGE_SETTINGS),
      hasPermission(PERMISSIONS.EXPORT_SETTINGS),
      hasPermission(PERMISSIONS.IMPORT_SETTINGS),
    ])

  if (!rowsResult.success) {
    throw new Error(
      errorT(getActionErrorKey(rowsResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const items = rowsResult.data
  const total = items.length
  const publicCount = items.filter((item) => item.isPublic).length
  const privateCount = total - publicCount
  const hasSummary = total > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <SettingsIcon className="size-4 text-foreground" />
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
                  {publicCount.toLocaleString(locale)}
                </span>{" "}
                {t("PUBLIC_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {privateCount.toLocaleString(locale)}
                </span>{" "}
                {t("PRIVATE_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <SettingsTable
        initialItems={items}
        canManage={canManage}
        canExport={canExport}
        canImport={canImport}
      />
    </div>
  )
}
