// المسار: app/[locale]/dashboard/pos-credits/page.tsx
// الوظيفة: صفحة إدارة ذمم نقطة البيع مع فحص الصلاحيات وجلب الملخص والزبائن.

import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { WalletCardsIcon } from "lucide-react"

import {
  getPosCreditCustomers,
  getPosCreditSummary,
} from "@/lib/actions/pos-credits"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { PosCreditsTable } from "@/components/dashboard/pos-credits/pos-credits-table"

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
  const canView = await hasPermission(PERMISSIONS.VIEW_POS_CREDITS_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "PosCreditsManagement" })

  const [customersRes, summaryRes] = await Promise.all([
    getPosCreditCustomers(),
    getPosCreditSummary(),
  ])

  const customers = customersRes.success ? customersRes.data : []

  const summary = summaryRes.success
    ? summaryRes.data
    : {
        totalDebtors: 0,
        totalBalanceDue: 0,
        totalCreditLimit: 0,
        totalAvailableCredit: 0,
        blockedCount: 0,
        overLimitCount: 0,
      }

  const totalCreditBalance = customers.reduce(
    (sum, row) => sum + (row.balance_due < 0 ? Math.abs(row.balance_due) : 0),
    0
  )

  const hasSummary =
    customers.length > 0 ||
    summary.totalDebtors > 0 ||
    summary.totalBalanceDue !== 0 ||
    totalCreditBalance > 0 ||
    summary.blockedCount > 0

  return (
    <PosCreditsTable
      initialCustomers={customers}
      header={
        <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <WalletCardsIcon className="size-4" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t("PAGE_TITLE")}
              </h1>
            </div>

            {hasSummary ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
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
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {totalCreditBalance.toLocaleString(locale)}
                  </span>{" "}
                  {t("TOTAL_CUSTOMER_CREDIT")}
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