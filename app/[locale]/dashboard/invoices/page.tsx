// المسار: app/[locale]/dashboard/invoices/page.tsx

import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ReceiptTextIcon } from "lucide-react"

import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { getInvoices } from "@/lib/actions/invoices"
import { InvoicesTable } from "@/components/dashboard/invoices/invoices-table"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "InvoicesManagement" })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_INVOICES_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "InvoicesManagement" })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const invoicesResult = await getInvoices({ limit: 100, offset: 0 })

  if (!invoicesResult.success) {
    throw new Error(errorT(getActionErrorKey(invoicesResult.error)))
  }

  const invoices = invoicesResult.data.items ?? []
  const total = invoicesResult.data.total
  const paidCount = invoices.filter(
    (invoice) => invoice.paymentStatus === "paid"
  ).length
  const pendingCount = invoices.length - paidCount
  const hasSummary = total > 0 || paidCount > 0 || pendingCount > 0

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
                {t("TOTAL_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  {paidCount.toLocaleString(locale)}
                </span>{" "}
                {t("PAID_COUNT")}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                <span className="font-semibold text-amber-600 dark:text-amber-400">
                  {pendingCount.toLocaleString(locale)}
                </span>{" "}
                {t("UNPAID_COUNT")}
              </span>
            </p>
          ) : (
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              {t("PAGE_DESCRIPTION")}
            </p>
          )}
        </div>
      </header>

      <InvoicesTable initialInvoices={invoices} />
    </div>
  )
}
