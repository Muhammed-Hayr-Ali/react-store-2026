import { getTranslations } from "next-intl/server"
import { UsersIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

import { getStaffAccessPageData } from "@/lib/actions/staff-access"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import { StaffAccessTable } from "@/components/dashboard/staff-access/staff-access-table"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "StaffAccessManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("PAGE_META_TITLE"),
    description: t("PAGE_META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "StaffAccessManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const pageDataResult = await getStaffAccessPageData()
  if (!pageDataResult.success) {
    throw new Error(errorT(getActionErrorKey(pageDataResult.error)))
  }

  const { users, roles, summary } = pageDataResult.data
  const { total, assigned, unassigned } = summary
  const hasSummary = total > 0 || assigned > 0 || unassigned > 0

  return (
    <StaffAccessTable
      initialUsers={users}
      availableRoles={roles}
      header={
        <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <UsersIcon className="size-4" />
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
                  {t("TOTAL_STAFF_COUNT")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {assigned.toLocaleString(locale)}
                  </span>{" "}
                  {t("ASSIGNED_STAFF_COUNT")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {unassigned.toLocaleString(locale)}
                  </span>{" "}
                  {t("UNASSIGNED_STAFF_COUNT")}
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