// المسار: components/dashboard/invoices/invoice-details-view.tsx
"use client"

import { useLocale, useTranslations } from "next-intl"
import {
  CreditCardIcon,
  ExternalLinkIcon,
  MapPinIcon,
  PhoneIcon,
  UserIcon,
} from "lucide-react"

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

export function OrderInvoiceDetailsView({ invoice }: OrderInvoiceDetailsViewProps) {
  const locale = useLocale()
  const t = useTranslations("OrderInvoiceDetails")

  const totalProfit = invoice.items.reduce(
    (sum, item) => sum + Number(item.lineProfit ?? 0),
    0
  )

  const addressParts = [
    invoice.city,
    invoice.area,
    invoice.streetAddress,
    invoice.buildingDetails,
  ].filter(Boolean)

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <UserIcon className="size-3.5" />
            {t("CUSTOMER_SECTION_TITLE")}
          </h2>
          <div className="flex items-start gap-2.5">
            <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
              {invoice.customerProfile?.avatar ? (
                <StorageImage
                  src={invoice.customerProfile.avatar}
                  bucket="avatars"
                  alt={invoice.customerName}
                  fill
                  sizes="36px"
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

        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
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

        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <CreditCardIcon className="size-3.5" />
            {t("PAYMENT_SECTION_TITLE")}
          </h2>
          <div className="space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("PAYMENT_METHOD_LABEL")}
              </span>
              <span className="font-medium text-foreground">
                {t(`METHOD_${invoice.paymentMethod.toUpperCase()}`)}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("PAYMENT_STATUS_LABEL")}
              </span>
              <Badge
                variant="outline"
                className="rounded-full px-2 py-0 text-[11px] font-normal"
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
            {invoice.paymentReceiptUrl && (
              <a
                href={invoice.paymentReceiptUrl}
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

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="border-b border-border/60 bg-muted/40 px-4 py-2.5">
          <h2 className="text-xs font-semibold text-foreground">
            {t("ITEMS_SECTION_TITLE")}
          </h2>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  {t("COLUMN_ITEM")}
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  {t("COLUMN_QTY")}
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground">
                  {t("COLUMN_UNIT_PRICE")} (SYP)
                </TableHead>
                <TableHead className="text-xs font-medium text-muted-foreground print:hidden">
                  {t("COLUMN_PROFIT")} (SYP)
                </TableHead>
                <TableHead className="text-end text-xs font-medium text-muted-foreground">
                  {t("COLUMN_LINE_TOTAL")} (SYP)
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoice.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="py-2.5">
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
                      {item.sourceCurrency === "USD" &&
                        item.sourceUnitPrice !== null && (
                          <span
                            dir="ltr"
                            className="text-[10px] text-muted-foreground tabular-nums"
                          >
                            ${item.sourceUnitPrice}
                          </span>
                        )}
                    </div>
                  </TableCell>
                  <TableCell className="py-2.5 text-xs tabular-nums">
                    {item.quantity.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="py-2.5 text-xs text-muted-foreground tabular-nums">
                    {item.unitPrice.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="py-2.5 text-xs text-emerald-600 tabular-nums dark:text-emerald-400 print:hidden">
                    {item.lineProfit.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="py-2.5 text-end text-sm font-semibold text-foreground tabular-nums">
                    {item.lineTotal.toLocaleString(locale)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="border-t border-border/60 bg-muted/20 px-4 py-4 sm:px-6">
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
            <div className="flex items-center justify-between border-t border-border/60 pt-2 text-sm font-bold text-foreground">
              <span>{t("TOTAL_LABEL")}</span>
              <span className="tabular-nums">
                {invoice.totalAmount.toLocaleString(locale)} SYP
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 text-[11px] text-emerald-600 dark:text-emerald-400 print:hidden">
              <span>{t("PROFIT_TOTAL_LABEL")}</span>
              <span className="font-semibold tabular-nums">
                {totalProfit.toLocaleString(locale)} SYP
              </span>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
