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
    <RolesTable
      initialRoles={roles}
      initialIsMobile={isMobile}
      header={
        <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <ShieldCheckIcon className="size-4" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t("PAGE_TITLE")}
              </h1>
            </div>

            {hasSummary ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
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
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t("PAGE_DESCRIPTION")}
              </p>
            )}
          </div>
        </div>
      }
    />
  )
}