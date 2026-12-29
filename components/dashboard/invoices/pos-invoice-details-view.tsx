// المسار: components/dashboard/invoices/pos-invoice-details-view.tsx
"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import { FileTextIcon, RotateCcwIcon, UserIcon, WalletIcon } from "lucide-react"

import type { PosInvoiceDetails } from "@/lib/actions/invoices/types"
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

interface PosInvoiceDetailsViewProps {
  invoice: PosInvoiceDetails
}

export function PosInvoiceDetailsView({ invoice }: PosInvoiceDetailsViewProps) {
  const t = useTranslations("PosInvoiceDetails")
  const locale = useLocale()
  const format = useFormatter()

  const totalProfit = invoice.items.reduce(
    (sum, item) => sum + Number(item.lineProfit ?? 0),
    0
  )

  return (
    <div className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <UserIcon className="size-3.5" />
            {t("CUSTOMER_AND_CASHIER_TITLE")}
          </h2>
          <div className="flex items-start gap-2.5">
            <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary">
              {invoice.customerAvatar ? (
                <StorageImage
                  src={invoice.customerAvatar}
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
              {invoice.customerPhone && (
                <bdi dir="ltr" className="block text-muted-foreground">
                  {formatPhoneDisplay(invoice.customerPhone)}
                </bdi>
              )}
              {invoice.customerProfile?.email && (
                <p className="truncate text-muted-foreground" dir="ltr">
                  {invoice.customerProfile.email}
                </p>
              )}
              <p className="text-muted-foreground">
                <span className="font-medium text-foreground">
                  {t("CASHIER_LABEL")}:{" "}
                </span>
                {invoice.cashierName}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <WalletIcon className="size-3.5" />
            {t("SETTLEMENT_TITLE")}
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
                {t(`STATUS_${invoice.status.toUpperCase()}`)}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">{t("PAID_AMOUNT")}</span>
              <span className="font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                {invoice.paidAmount.toLocaleString(locale)} SYP
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-muted-foreground">
                {t("CREDIT_AMOUNT")}
              </span>
              <span className="font-semibold text-amber-600 tabular-nums dark:text-amber-400">
                {invoice.creditAmount.toLocaleString(locale)} SYP
              </span>
            </div>
            {invoice.refundedAmount > 0 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">
                  {t("REFUNDED_AMOUNT")}
                </span>
                <span className="font-semibold text-destructive tabular-nums">
                  {invoice.refundedAmount.toLocaleString(locale)} SYP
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
          </div>
        </section>
      </div>

      {invoice.notes && (
        <section className="rounded-xl border border-border bg-card p-4 shadow-xs">
          <h2 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
            <FileTextIcon className="size-3.5" />
            {t("NOTES_TITLE")}
          </h2>
          <p className="text-xs leading-relaxed text-foreground">
            {invoice.notes}
          </p>
        </section>
      )}

      <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="flex items-center justify-between gap-2 border-b border-border/60 bg-muted/40 px-4 py-2.5">
          <h2 className="text-xs font-semibold text-foreground">
            {t("ITEMS_SECTION_TITLE")}
          </h2>
          {invoice.hasDraftItems && (
            <Badge variant="outline" className="rounded-full text-[10px]">
              {t("HAS_DRAFT_ITEMS")}
            </Badge>
          )}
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
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-medium text-foreground">
                        {item.productName}
                      </span>
                      {item.wasInactiveAtSale && (
                        <Badge variant="outline" className="text-[10px]">
                          {t("WAS_INACTIVE")}
                        </Badge>
                      )}
                    </div>
                    {(item.variantName || item.sku || item.barcode) && (
                      <p className="text-[11px] text-muted-foreground">
                        {[item.variantName, item.sku, item.barcode]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    )}
                    {item.sourceCurrency === "USD" &&
                      item.sourceUnitPrice !== null && (
                        <p
                          dir="ltr"
                          className="text-[10px] text-muted-foreground tabular-nums"
                        >
                          ${item.sourceUnitPrice}
                        </p>
                      )}
                    {item.returnedQuantity > 0 && (
                      <p className="text-[11px] text-amber-600 tabular-nums dark:text-amber-400">
                        {t("RETURNED_QTY", { qty: item.returnedQuantity })}
                      </p>
                    )}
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

      {invoice.returns.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          <div className="flex items-center gap-1.5 border-b border-border/60 bg-muted/40 px-4 py-2.5">
            <RotateCcwIcon className="size-3.5 text-muted-foreground" />
            <h2 className="text-xs font-semibold text-foreground">
              {t("RETURNS_SECTION_TITLE")}
            </h2>
          </div>
          <div className="divide-y divide-border/60 text-xs">
            {invoice.returns.map((ret) => (
              <div
                key={ret.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-semibold" dir="ltr">
                    #{ret.returnNumber}
                  </span>
                  {ret.reason && (
                    <p className="text-[11px] text-muted-foreground">
                      {ret.reason}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="text-muted-foreground">
                    {format.dateTime(new Date(ret.createdAt), {
                      dateStyle: "short",
                    })}
                  </span>
                  <span className="font-semibold text-destructive">
                    -{ret.refundAmount.toLocaleString(locale)} SYP
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
