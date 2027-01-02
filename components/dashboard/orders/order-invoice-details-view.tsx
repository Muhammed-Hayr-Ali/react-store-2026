"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  CreditCardIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "lucide-react"

import { getOrderReceiptSignedUrl } from "@/lib/actions/orders"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { StorageImage } from "@/components/shared/storage-image"
import { Badge } from "@/components/ui/badge"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { InvoiceDetails } from "@/lib/actions/orders/order-invoices-types"

interface OrderInvoiceDetailsViewProps {
  invoice: InvoiceDetails
}

function useReceiptHref(receiptPath: string | null) {
  const isDirectUrl = Boolean(receiptPath && /^https?:\/\//i.test(receiptPath))
  const storagePath = receiptPath && !isDirectUrl ? receiptPath : null

  const [signedState, setSignedState] = React.useState<{
    path: string
    url: string | null
  } | null>(null)

  React.useEffect(() => {
    if (!storagePath) return

    let active = true
    void getOrderReceiptSignedUrl(storagePath).then((res) => {
      if (active) {
        setSignedState({
          path: storagePath,
          url: res.success ? res.data : null,
        })
      }
    })

    return () => {
      active = false
    }
  }, [storagePath])

  if (!receiptPath) return { loading: false, href: null }
  if (isDirectUrl) return { loading: false, href: receiptPath }

  const ready = signedState?.path === storagePath
  return {
    loading: !ready,
    href: ready ? signedState.url : null,
  }
}

export function OrderInvoiceDetailsView({
  invoice,
}: OrderInvoiceDetailsViewProps) {
  const locale = useLocale()
  const t = useTranslations("OrderInvoiceDetails")
  const receipt = useReceiptHref(invoice.paymentReceiptUrl)

  const addressParts = [
    invoice.city,
    invoice.area,
    invoice.streetAddress,
    invoice.buildingDetails,
  ].filter(Boolean)

  return (
    <div className="space-y-3">
      <div className="grid gap-3 md:grid-cols-3">
        <section className="rounded-3xl bg-background p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <UserIcon className="size-3.5" />
            {t("CUSTOMER_SECTION_TITLE")}
          </h2>
          <div className="flex items-start gap-3">
            <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70">
              {invoice.customerProfile?.avatar ? (
                <StorageImage
                  src={invoice.customerProfile.avatar}
                  bucket="avatars"
                  alt={invoice.customerName}
                  fill
                  sizes="40px"
                  className="size-full object-cover"
                />
              ) : (
                <UserIcon className="size-4 text-primary" />
              )}
            </div>
            <div className="min-w-0 space-y-1 text-xs">
              <p className="truncate text-sm font-medium text-foreground">
                {invoice.customerName}
              </p>
              <p className="flex items-center gap-1 text-muted-foreground">
                <PhoneIcon className="size-3" />
                <bdi dir="ltr">{formatPhoneDisplay(invoice.customerPhone)}</bdi>
              </p>
              {invoice.customerProfile?.email && (
                <p className="truncate text-muted-foreground" dir="ltr">
                  {invoice.customerProfile.email}
                </p>
              )}
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-background p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <MapPinIcon className="size-3.5" />
            {t("DELIVERY_SECTION_TITLE")}
          </h2>
          <div className="space-y-1.5 text-xs text-muted-foreground">
            <p className="text-sm font-medium text-foreground">
              {addressParts.join(" · ") || "—"}
            </p>
            {invoice.country && <p>{invoice.country}</p>}
            {invoice.deliveryNotes && (
              <p className="leading-relaxed">
                <span className="font-medium text-foreground">
                  {t("DELIVERY_NOTES_LABEL")}:{" "}
                </span>
                {invoice.deliveryNotes}
              </p>
            )}
          </div>
        </section>

        <section className="rounded-3xl bg-background p-4 sm:p-5">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <CreditCardIcon className="size-3.5" />
            {t("PAYMENT_SECTION_TITLE")}
          </h2>
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("PAYMENT_METHOD_LABEL")}
              </span>
              <span className="rounded-full bg-muted/60 px-2.5 py-0.5 font-medium text-foreground">
                {t(`METHOD_${invoice.paymentMethod.toUpperCase()}`)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("PAYMENT_STATUS_LABEL")}
              </span>
              <Badge
                variant="outline"
                className="rounded-full border-transparent bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium"
              >
                {t(`PAYMENT_${invoice.paymentStatus.toUpperCase()}`)}
              </Badge>
            </div>
            {invoice.paymentReference && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("PAYMENT_REFERENCE_LABEL")}
                </span>
                <span className="font-mono text-foreground" dir="ltr">
                  {invoice.paymentReference}
                </span>
              </div>
            )}
            {invoice.exchangeRateUsed !== null && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("EXCHANGE_RATE_LABEL")}
                </span>
                <span className="text-foreground tabular-nums">
                  {invoice.exchangeRateUsed.toLocaleString(locale)} SYP
                </span>
              </div>
            )}
            {invoice.paymentReceiptUrl && receipt.href && (
              <a
                href={receipt.href}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 pt-1 text-primary hover:underline print:hidden"
              >
                <span>{t("VIEW_RECEIPT_ACTION")}</span>
                <ExternalLinkIcon className="size-3" />
              </a>
            )}
          </div>
        </section>
      </div>

      <section className="overflow-hidden rounded-3xl bg-background">
        <div className="border-b border-border/50 bg-muted/35 px-4 py-3">
          <h2 className="text-xs font-semibold text-foreground">
            {t("ITEMS_SECTION_TITLE")}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <Table className="border-separate border-spacing-0">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-11 border-b border-border/50 px-4 text-xs font-medium text-muted-foreground">
                  {t("COLUMN_ITEM")}
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 px-4 text-xs font-medium text-muted-foreground">
                  {t("COLUMN_UNIT_PRICE")} (SYP)
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 px-4 text-xs font-medium text-muted-foreground">
                  {t("COLUMN_QTY")}
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 px-4 text-end text-xs font-medium text-muted-foreground">
                  {t("COLUMN_LINE_TOTAL")} (SYP)
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody className="[&_td]:border-b [&_td]:border-border/40 [&_tr:last-child_td]:border-0">
              {invoice.items.map((item) => (
                <TableRow
                  key={item.id}
                  className="transition-colors hover:bg-muted/35"
                >
                  <TableCell className="px-4 py-3">
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-foreground">
                        {item.productName}
                      </span>
                      {(item.variantName || item.sku) && (
                        <span className="text-[11px] text-muted-foreground">
                          {[item.variantName, item.sku]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs text-muted-foreground tabular-nums">
                    {item.unitPrice.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-xs tabular-nums">
                    {item.quantity.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-end text-sm font-semibold text-foreground tabular-nums">
                    {item.lineTotal.toLocaleString(locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="border-t border-border/50 bg-muted/25 px-4 py-4 sm:px-6">
          <div className="ms-auto max-w-xs space-y-2 text-xs">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>{t("SUBTOTAL_LABEL")}</span>
              <span className="tabular-nums">
                {invoice.subtotalAmount.toLocaleString(locale)} SYP
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>{t("DELIVERY_FEE_LABEL")}</span>
              <span className="tabular-nums">
                {invoice.deliveryFee.toLocaleString(locale)} SYP
              </span>
            </div>
            {invoice.discountAmount > 0 && (
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                <span>{t("DISCOUNT_LABEL")}</span>
                <span className="tabular-nums">
                  -{invoice.discountAmount.toLocaleString(locale)} SYP
                </span>
              </div>
            )}
            <div className="flex items-center justify-between border-t border-border/50 pt-2 text-sm font-bold text-foreground">
              <span>{t("TOTAL_LABEL")}</span>
              <span className="tabular-nums">
                {invoice.totalAmount.toLocaleString(locale)} SYP
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}