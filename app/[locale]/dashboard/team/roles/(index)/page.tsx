/**
 * @file app/[locale]/dashboard/team/roles/(index)/page.tsx
 * @role Roles and permissions management dashboard page.
 * @inputs params, locale
 * @outputs Rendered JSX.
 */

import { getTranslations } from "next-intl/server"
import { ShieldCheckIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { RolesTable } from "@/components/dashboard/roles/roles-table"
import { getRolesPageData, hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { notFound } from "next/navigation"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "RolesManagement" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("PAGE_META_TITLE"),
    description: t("PAGE_META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "RolesManagement" })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

    const canView = await hasPermission(PERMISSIONS.MANAGE_ROLES)

  if (!canView) {
    notFound()
  }



  const pageDataResult = await getRolesPageData()
  if (!pageDataResult.success) {
    throw new Error(errorT(getActionErrorKey(pageDataResult.error)))
  }

  const { roles, summary, isMobile } = pageDataResult.data
  const { total, active, empty } = summary
  const hasSummary = total > 0 || active > 0 || empty > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <ShieldCheckIcon className="size-4 text-foreground" />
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
                {t("TOTAL_ROLES_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {active.toLocaleString(locale)}
                </span>{" "}
                {t("ACTIVE_ROLES_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {empty.toLocaleString(locale)}
                </span>{" "}
                {t("EMPTY_ROLES_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <RolesTable initialRoles={roles} initialIsMobile={isMobile} />
    </div>
  )
}