import { getTranslations } from "next-intl/server"
import { UsersIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getUsersPageData } from "@/lib/actions/users/queries/get-users-page-data"
import { UsersTable } from "@/components/dashboard/users/users-table"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { notFound } from "next/navigation"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "UsersManagement" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.MANAGE_USERS)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "UsersManagement" })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const pageDataResult = await getUsersPageData()
  if (!pageDataResult.success) {
    throw new Error(
      errorT(getActionErrorKey(pageDataResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const { users, summary, isMobile } = pageDataResult.data
  const { total, active, banned } = summary
  const hasSummary = total > 0 || active > 0 || banned > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <UsersIcon className="size-4 text-foreground" />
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
                <span className="font-semibold text-destructive">
                  {banned.toLocaleString(locale)}
                </span>{" "}
                {t("BANNED_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <UsersTable data={users} initialIsMobile={isMobile} />
    </div>
  )
}