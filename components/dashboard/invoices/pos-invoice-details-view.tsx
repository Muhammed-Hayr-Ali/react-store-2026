"use client"

import { useFormatter, useLocale, useTranslations } from "next-intl"
import {
  FileTextIcon,
  PackageIcon,
  RotateCcwIcon,
  UserIcon,
  WalletIcon,
} from "lucide-react"

import type { PosInvoiceDetails } from "@/lib/actions/invoices/types"
import { cn } from "@/lib/utils"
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
  const dir = locale === "ar" ? "rtl" : "ltr"
  const statusClass =
    invoice.status === "paid"
      ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
      : invoice.status === "refunded" ||
          invoice.status === "partially_refunded" ||
          invoice.status === "voided"
        ? "bg-destructive/12 text-destructive"
        : "bg-amber-500/12 text-amber-700 dark:text-amber-400"

  return (
    <div dir={dir} className="space-y-3 text-start">
      <div className="grid gap-3 md:grid-cols-2">
        <section className="rounded-3xl bg-background p-5 text-start">
          <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <UserIcon className="size-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {t("CUSTOMER_AND_CASHIER_TITLE")}
            </h2>
          </div>
          <div className="flex items-start justify-start gap-3">
            <div className="relative flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70">
              {invoice.customerAvatar ? (
                <StorageImage
                  src={invoice.customerAvatar}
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
            <div className="min-w-0 flex-1 space-y-1 text-start text-xs">
              <p className="truncate text-start text-sm font-medium text-foreground">
                <bdi>{invoice.customerName}</bdi>
              </p>
              {invoice.customerPhone && (
                <p className="truncate text-start text-muted-foreground">
                  <bdi dir="ltr">
                    {formatPhoneDisplay(invoice.customerPhone)}
                  </bdi>
                </p>
              )}
              {invoice.customerProfile?.email && (
                <p className="truncate text-start text-muted-foreground">
                  <bdi dir="ltr">{invoice.customerProfile.email}</bdi>
                </p>
              )}
              <p className="truncate text-start text-muted-foreground">
                <span className="font-medium text-foreground">
                  {t("CASHIER_LABEL")}:{" "}
                </span>
                <bdi>{invoice.cashierName}</bdi>
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-3xl bg-background p-5 text-start">
          <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <WalletIcon className="size-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {t("SETTLEMENT_TITLE")}
            </h2>
          </div>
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
                className={cn(
                  "rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium",
                  statusClass
                )}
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
          </div>
        </section>
      </div>

      {invoice.notes && (
        <section className="rounded-3xl bg-background p-5 text-start">
          <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <FileTextIcon className="size-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {t("NOTES_TITLE")}
            </h2>
          </div>
          <p className="text-start text-xs leading-relaxed text-foreground">
            <bdi>{invoice.notes}</bdi>
          </p>
        </section>
      )}

      <section className="overflow-hidden rounded-3xl bg-background">
        <div className="flex items-center justify-between gap-2 border-b border-border/50 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <PackageIcon className="size-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {t("ITEMS_SECTION_TITLE")}
            </h2>
          </div>
          {invoice.hasDraftItems && (
            <Badge
              variant="outline"
              className="rounded-full border-transparent bg-amber-500/12 text-[10px] font-medium text-amber-700 dark:text-amber-400"
            >
              {t("HAS_DRAFT_ITEMS")}
            </Badge>
          )}
        </div>

        <div className="overflow-x-auto">
          <Table className="border-separate border-spacing-0">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="h-11 border-b border-border/50 bg-muted/35 px-4 text-start text-xs font-medium text-muted-foreground">
                  {t("COLUMN_ITEM")}
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 bg-muted/35 px-4 text-start text-xs font-medium text-muted-foreground">
                  {t("COLUMN_UNIT_PRICE")} (SYP)
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 bg-muted/35 px-4 text-start text-xs font-medium text-muted-foreground">
                  {t("COLUMN_QTY")}
                </TableHead>
                <TableHead className="h-11 border-b border-border/50 bg-muted/35 px-4 text-end text-xs font-medium text-muted-foreground">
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
                  <TableCell className="px-4 py-3 text-start">
                    <span className="block text-sm font-medium text-foreground">
                      <bdi>{item.productName}</bdi>
                    </span>

                    {(item.variantName ||
                      item.sku ||
                      item.barcode ||
                      item.wasInactiveAtSale) && (
                      <div className="mt-0.5 flex flex-wrap items-center justify-start gap-1.5 text-[11px] text-muted-foreground">
                        {(item.variantName || item.sku || item.barcode) && (
                          <bdi>
                            {[item.variantName, item.sku, item.barcode]
                              .filter(Boolean)
                              .join(" · ")}
                          </bdi>
                        )}
                        {item.wasInactiveAtSale && (
                          <bdi>{t("WAS_INACTIVE")}</bdi>
                        )}
                      </div>
                    )}

                    {item.returnedQuantity > 0 && (
                      <p className="mt-0.5 text-start text-[11px] text-amber-600 tabular-nums dark:text-amber-400">
                        {t("RETURNED_QTY", { qty: item.returnedQuantity })}
                      </p>
                    )}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-start text-xs text-muted-foreground tabular-nums">
                    {item.unitPrice.toLocaleString(locale)}
                  </TableCell>
                  <TableCell className="px-4 py-3 text-start text-xs tabular-nums">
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

        <div className="border-t border-border/50 p-3 sm:p-4">
          <div className="ms-auto max-w-xs space-y-2 rounded-2xl bg-muted/40 px-4 py-3 text-xs">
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
            <div className="flex items-center justify-between border-t border-border/50 pt-2 text-sm font-bold text-foreground">
              <span>{t("TOTAL_LABEL")}</span>
              <span className="tabular-nums">
                {invoice.totalAmount.toLocaleString(locale)} SYP
              </span>
            </div>
          </div>
        </div>
      </section>

      {invoice.returns.length > 0 && (
        <section className="overflow-hidden rounded-3xl bg-background">
          <div className="flex items-center gap-2.5 border-b border-border/50 px-5 py-4">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
              <RotateCcwIcon className="size-4" />
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              {t("RETURNS_SECTION_TITLE")}
            </h2>
          </div>
          <div className="divide-y divide-border/40 text-xs">
            {invoice.returns.map((ret) => (
              <div
                key={ret.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3"
              >
                <div className="space-y-0.5 text-start">
                  <span className="font-mono font-semibold" dir="ltr">
                    #{ret.returnNumber}
                  </span>
                  {ret.reason && (
                    <p className="text-[11px] text-muted-foreground">
                      <bdi>{ret.reason}</bdi>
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