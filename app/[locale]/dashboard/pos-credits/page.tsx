import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { WalletCardsIcon } from "lucide-react"

import { PosCreditsTable } from "@/components/dashboard/pos-credits/pos-credits-table"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  getPosCreditCustomers,
  getPosCreditSummary,
} from "@/lib/actions/pos-credits"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "PosCreditsManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_ORDERS_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })
  const t = await getTranslations({ locale, namespace: "PosCreditsManagement" })

  const [customersRes, summaryRes] = await Promise.all([
    getPosCreditCustomers(),
    getPosCreditSummary(),
  ])

  if (!customersRes.success || !customersRes.data) {
    throw new Error(
      errorT(getActionErrorKey(customersRes.error ?? "UNEXPECTED_ERROR"))
    )
  }

  if (!summaryRes.success || !summaryRes.data) {
    throw new Error(
      errorT(getActionErrorKey(summaryRes.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const summary = summaryRes.data
  const hasSummary =
    summary.totalDebtors > 0 ||
    summary.totalBalanceDue > 0 ||
    summary.blockedCount > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <WalletCardsIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>

          {hasSummary ? (
            <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
              <span>
                <span className="font-semibold text-foreground">
                  {summary.totalDebtors.toLocaleString(locale)}
                </span>{" "}
                {t("DEBTORS_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {summary.totalBalanceDue.toLocaleString(locale)}
                </span>{" "}
                {t("TOTAL_BALANCE_DUE")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-destructive">
                  {summary.blockedCount.toLocaleString(locale)}
                </span>{" "}
                {t("BLOCKED_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </div>

      <PosCreditsTable initialCustomers={customersRes.data} />
    </div>
  )
}
