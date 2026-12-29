// المسار: app/[locale]/dashboard/invoices/pos/page.tsx

import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ReceiptTextIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { getPosInvoices } from "@/lib/actions/invoices/queries/get-pos-invoices"
import { PosInvoicesTable } from "@/components/dashboard/invoices/pos-invoices-table"
  
interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "PosInvoicesManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function DashboardPosInvoicesPage({ params }: PageProps) {
  const canView = await hasPermission([
    PERMISSIONS.VIEW_INVOICES_DASHBOARD,
    PERMISSIONS.READ_INVOICES,
    PERMISSIONS.MANAGE_INVOICES,
  ])
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "PosInvoicesManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const result = await getPosInvoices({ limit: 100, offset: 0 })

  if (!result.success) {
    throw new Error(errorT(getActionErrorKey(result.error ?? "UNEXPECTED_ERROR")))
  }

  const invoices = result.data.items ?? []
  const total = result.data.total

  let paidCount = 0
  let creditCount = 0
  let refundedCount = 0

  for (const inv of invoices) {
    if (inv.status === "paid") paidCount += 1
    else if (inv.status === "credit" || inv.status === "partial") creditCount += 1
    else if (
      inv.status === "refunded" ||
      inv.status === "partially_refunded" ||
      inv.status === "voided"
    ) {
      refundedCount += 1
    }
  }

  const hasSummary = total > 0 || paidCount > 0 || creditCount > 0 || refundedCount > 0

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <ReceiptTextIcon className="size-4 text-foreground" />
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
                  {paidCount.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_PAID")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {creditCount.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_CREDIT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-destructive">
                  {refundedCount.toLocaleString(locale)}
                </span>{" "}
                {t("FILTER_REFUNDED")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </header>

      <PosInvoicesTable data={invoices} />
    </div>
  )
}