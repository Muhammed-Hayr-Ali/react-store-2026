// المسار: app/[locale]/dashboard/invoices/[id]/page.tsx

import Link from "next/link"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ArrowLeftIcon, ReceiptTextIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { getInvoiceById } from "@/lib/actions/invoices"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_CONFIG } from "@/lib/config/app_config"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { InvoiceDetailsView } from "@/components/dashboard/invoices/invoice-details-view"
import { PrintInvoiceButton } from "@/components/dashboard/invoices/print-invoice-button"
import { OrderInvoiceDetailsView } from "@/components/dashboard/orders/order-invoice-details-view"

interface PageProps {
  params: Promise<{
    locale: string
    id: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale, id } = await params
  const t = await getTranslations({
    locale,
    namespace: "OrderInvoiceDetails",
  })
  const result = await getInvoiceById(id)
  const number = result.success ? result.data.orderNumber : ""

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: number ? t("META_TITLE_WITH_NUMBER", { number }) : t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function DashboardInvoiceDetailsPage({
  params,
}: PageProps) {
  const canView = await hasPermission([
    PERMISSIONS.VIEW_INVOICES_DASHBOARD,
    PERMISSIONS.READ_INVOICES,
    PERMISSIONS.MANAGE_INVOICES,
  ])
  if (!canView) {
    notFound()
  }

  const { locale, id } = await params
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })
  const t = await getTranslations({
    locale,
    namespace: "OrderInvoiceDetails",
  })

  const invoiceResult = await getInvoiceById(id)

  if (!invoiceResult.success) {
    if (
      invoiceResult.error === "ORDER_NOT_FOUND" ||
      invoiceResult.error === "INVALID_ORDER_ID"
    ) {
      notFound()
    }
    throw new Error(
      errorT(getActionErrorKey(invoiceResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const invoice = invoiceResult.data
  const canPrint = await hasPermission([
    PERMISSIONS.PRINT_INVOICES,
    PERMISSIONS.MANAGE_INVOICES,
  ])

  const formattedDate = new Intl.DateTimeFormat(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(invoice.createdAt))

  const paymentTone =
    invoice.paymentStatus === "paid"
      ? "text-emerald-600 dark:text-emerald-400"
      : invoice.paymentStatus === "refunded" ||
          invoice.paymentStatus === "failed"
        ? "text-destructive"
        : "text-amber-600 dark:text-amber-400"

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between print:pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <ReceiptTextIcon className="size-4 text-foreground" />
            </span>
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
              {t("PAGE_TITLE", { number: invoice.orderNumber })}
            </h1>
          </div>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
            <span>{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${paymentTone}`}>
              {t(`PAYMENT_${invoice.paymentStatus.toUpperCase()}`)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <span className="font-semibold text-foreground">
                {invoice.itemsCount.toLocaleString(locale)}
              </span>{" "}
              {t("ITEMS_COUNT")}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t(`ORDER_STATUS_${invoice.status.toUpperCase()}`)}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-8 gap-1.5 text-xs"
          >
            <Link href={`/${locale}${APP_ROUTES.DASHBOARD.INVOICES}`}>
              <ArrowLeftIcon className="size-3.5 rtl:rotate-180" />
              {t("BACK_TO_INVOICES")}
            </Link>
          </Button>
          {canPrint && <PrintInvoiceButton label={t("PRINT_ACTION")} />}
        </div>
      </div>

      <OrderInvoiceDetailsView invoice={invoice} />
    </div>
  )
}
