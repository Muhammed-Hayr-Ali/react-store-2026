// المسار: app/[locale]/dashboard/invoices/pos/[id]/page.tsx

import Link from "next/link"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ArrowLeftIcon, ReceiptTextIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { getPosInvoiceById } from "@/lib/actions/invoices/queries/get-pos-invoice-by-id"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { PrintPosInvoiceButton } from "@/components/dashboard/invoices/print-pos-invoice-button"
import { PosInvoiceDetailsView } from "@/components/dashboard/invoices/pos-invoice-details-view"
import { APP_ROUTES } from "@/lib/config/app-routes"

interface PageProps {
  params: Promise<{ locale: string; id: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale, id } = await params
  const t = await getTranslations({ locale, namespace: "PosInvoiceDetails" })
  const result = await getPosInvoiceById(id)
  const saleNumber = result.success ? result.data.saleNumber : ""

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: saleNumber
      ? t("META_TITLE_WITH_NUMBER", { number: saleNumber })
      : t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function DashboardPosInvoiceDetailsPage({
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
  const t = await getTranslations({ locale, namespace: "PosInvoiceDetails" })

  const result = await getPosInvoiceById(id)

  if (!result.success) {
    if (
      result.error === "POS_SALE_NOT_FOUND" ||
      result.error === "INVALID_POS_SALE_ID"
    ) {
      notFound()
    }
    throw new Error(
      errorT(getActionErrorKey(result.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const invoice = result.data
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

  const statusTone =
    invoice.status === "paid"
      ? "text-emerald-600 dark:text-emerald-400"
      : invoice.status === "refunded" ||
          invoice.status === "partially_refunded" ||
          invoice.status === "voided"
        ? "text-destructive"
        : "text-amber-600 dark:text-amber-400"

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between print:pb-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <ReceiptTextIcon className="size-4 text-foreground" />
            </span>
            <h1 className="truncate text-xl font-bold tracking-tight text-foreground tabular-nums sm:text-2xl">
              {t("PAGE_TITLE", { number: invoice.saleNumber })}
            </h1>
          </div>

          <p className="mt-1.5 flex flex-wrap items-center gap-x-1.5 text-xs leading-relaxed text-muted-foreground tabular-nums sm:text-sm">
            <span>{formattedDate}</span>
            <span aria-hidden="true">·</span>
            <span className={`font-semibold ${statusTone}`}>
              {t(`STATUS_${invoice.status.toUpperCase()}`)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <span className="font-semibold text-foreground">
                {invoice.itemsQuantity.toLocaleString(locale)}
              </span>{" "}
              {t("ITEMS_COUNT")}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t(`METHOD_${invoice.paymentMethod.toUpperCase()}`)}</span>
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2 print:hidden">
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-8 gap-1.5 text-xs"
          >
            <Link href={`/${locale}/${APP_ROUTES.DASHBOARD.POS_CREDITS}`}>
              <ArrowLeftIcon className="size-3.5 rtl:rotate-180" />
              {t("POS_CREDITS")}
            </Link>
          </Button>
          <Button
            variant="outline"
            size="sm"
            asChild
            className="h-8 gap-1.5 text-xs"
          >
            <Link href={`/${locale}/${APP_ROUTES.DASHBOARD.INVOICES}`}>
              <ArrowLeftIcon className="size-3.5 rtl:rotate-180" />
              {t("BACK_TO_POS_INVOICES")}
            </Link>
          </Button>
          {canPrint && (
            <PrintPosInvoiceButton
              invoice={invoice}
              label={t("PRINT_ACTION")}
            />
          )}
        </div>
      </header>

      <PosInvoiceDetailsView invoice={invoice} />
    </div>
  )
}
