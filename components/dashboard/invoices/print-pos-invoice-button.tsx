// المسار: components/dashboard/invoices/print-pos-invoice-button.tsx
"use client"

import * as React from "react"
import { useReactToPrint } from "react-to-print"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { PrinterIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import type { PosInvoiceDetails } from "@/lib/actions/invoices/types"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { APP_CONFIG } from "@/lib/config/app_config"

interface PrintPosInvoiceButtonProps {
  invoice: PosInvoiceDetails
  label: string
  className?: string
}

export function PrintPosInvoiceButton({
  invoice,
  label,
  className,
}: PrintPosInvoiceButtonProps) {
  const t = useTranslations("PosInvoiceDetails")
  const locale = useLocale()
  const format = useFormatter()
  const dir = locale === "ar" ? "rtl" : "ltr"

  const printRef = React.useRef<HTMLDivElement>(null)
  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `POS-Invoice-${invoice.saleNumber}`,
  })

  return (
    <>
      <div className="hidden">
        <div
          ref={printRef}
          dir={dir}
          className="mx-auto w-full max-w-[210mm] bg-white p-8 text-black"
        >
          <div className="flex items-start justify-between border-b-2 border-black pb-4">
            <div>
              <p className="text-xl font-extrabold">{APP_CONFIG.NAME}</p>
              <p className="text-xs text-neutral-600">{t("PRINT_SUBTITLE")}</p>
            </div>
            <div className="text-end">
              <p dir="ltr" className="font-mono text-lg font-extrabold">
                #{invoice.saleNumber}
              </p>
              <p className="text-xs text-neutral-600 tabular-nums">
                {format.dateTime(new Date(invoice.createdAt), {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 border-b border-neutral-300 py-4 text-xs">
            <div>
              <p className="font-bold text-neutral-500">
                {t("CUSTOMER_LABEL")}
              </p>
              <p className="font-semibold">{invoice.customerName}</p>
              {invoice.customerPhone && (
                <p dir="ltr" className="font-mono text-neutral-700">
                  {formatPhoneDisplay(invoice.customerPhone)}
                </p>
              )}
            </div>
            <div className="text-end">
              <p className="font-bold text-neutral-500">{t("CASHIER_LABEL")}</p>
              <p className="font-semibold">{invoice.cashierName}</p>
              <p className="text-neutral-700">
                {t(`METHOD_${invoice.paymentMethod.toUpperCase()}`)} ·{" "}
                {t(`STATUS_${invoice.status.toUpperCase()}`)}
              </p>
            </div>
          </div>

          <table className="mt-4 w-full border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-black bg-neutral-100">
                <th className="px-3 py-2 text-start">{t("COLUMN_ITEM")}</th>
                <th className="px-3 py-2 text-center">{t("COLUMN_QTY")}</th>
                <th className="px-3 py-2 text-end">
                  {t("COLUMN_UNIT_PRICE")} (SYP)
                </th>
                <th className="px-3 py-2 text-end">
                  {t("COLUMN_LINE_TOTAL")} (SYP)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {invoice.items.map((item) => (
                <tr key={item.id}>
                  <td className="px-3 py-2">{item.productName}</td>
                  <td className="px-3 py-2 text-center font-mono tabular-nums">
                    {item.quantity}
                  </td>
                  <td className="px-3 py-2 text-end tabular-nums">
                    {item.unitPrice.toLocaleString(locale)}
                  </td>
                  <td className="px-3 py-2 text-end font-semibold tabular-nums">
                    {item.lineTotal.toLocaleString(locale)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="mt-5 flex justify-end">
            <div className="w-64 space-y-1.5 border-t-2 border-black pt-2.5 text-xs">
              <div className="flex justify-between">
                <span>{t("SUBTOTAL_LABEL")}</span>
                <span className="tabular-nums">
                  {invoice.subtotalAmount.toLocaleString(locale)} SYP
                </span>
              </div>
              {invoice.discountAmount > 0 && (
                <div className="flex justify-between">
                  <span>{t("DISCOUNT_LABEL")}</span>
                  <span className="tabular-nums">
                    -{invoice.discountAmount.toLocaleString(locale)} SYP
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-black pt-1.5 text-sm font-extrabold">
                <span>{t("TOTAL_LABEL")}</span>
                <span className="tabular-nums">
                  {invoice.totalAmount.toLocaleString(locale)} SYP
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Button
        type="button"
        size="sm"
        onClick={() => handlePrint()}
        className={className ?? "h-8 gap-1.5 text-xs"}
      >
        <PrinterIcon className="size-3.5" />
        <span>{label}</span>
      </Button>
    </>
  )
}
