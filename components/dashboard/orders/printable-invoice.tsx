// المسار: components/dashboard/invoices/printable-invoice.tsx
"use client"

import * as React from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import type { InvoiceDetails } from "@/lib/actions/orders/order-invoices-types"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { APP_CONFIG } from "@/lib/config/app_config"

interface PrintableInvoiceProps {
  invoice: InvoiceDetails
  ref?: React.Ref<HTMLDivElement>
}

export function PrintableInvoice({ invoice, ref }: PrintableInvoiceProps) {
  const locale = useLocale()
  const format = useFormatter()
  const t = useTranslations("OrderInvoiceDetails")
  const dir = locale === "ar" ? "rtl" : "ltr"
  const separator = locale === "ar" ? "، " : ", "

  const fullAddress = [
    invoice.city,
    invoice.area,
    invoice.streetAddress,
    invoice.buildingDetails,
  ]
    .filter(Boolean)
    .join(separator)

  const totalQty = invoice.items.reduce(
    (sum, item) => sum + Number(item.quantity ?? 0),
    0
  )

  return (
    <div
      ref={ref}
      dir={dir}
      className="mx-auto w-full max-w-[210mm] bg-white p-8 text-black print:p-6"
    >
      <style type="text/css" media="print">
        {`@page { size: A4 portrait; margin: 12mm; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }`}
      </style>

      {/* الترويسة */}
      <div className="flex items-start justify-between gap-6 border-b-2 border-black pb-5">
        <div>
          <p className="text-xl font-extrabold tracking-tight">
            {APP_CONFIG.NAME}
          </p>
          <p className="mt-1 text-xs text-neutral-600">
            {t("PRINT_SUBTITLE")}
          </p>
        </div>

        <div className="text-end">
          <p className="text-xs font-semibold text-neutral-600">
            {t("PRINT_INVOICE_LABEL")}
          </p>
          <p dir="ltr" className="font-mono text-lg font-extrabold">
            #{invoice.orderNumber}
          </p>
          <p className="mt-0.5 text-xs text-neutral-600 tabular-nums">
            {format.dateTime(new Date(invoice.createdAt), {
              dateStyle: "medium",
              timeStyle: "short",
            })}
          </p>
        </div>
      </div>

      {/* بيانات الزبون والتوصيل */}
      <div className="grid grid-cols-2 gap-6 border-b border-neutral-300 py-5 text-xs">
        <div className="space-y-1">
          <p className="font-bold text-neutral-500">
            {t("CUSTOMER_SECTION_TITLE")}
          </p>
          <p className="text-sm font-bold">{invoice.customerName}</p>
          <p dir="ltr" className="font-mono text-neutral-700">
            {formatPhoneDisplay(invoice.customerPhone)}
          </p>
          {invoice.customerProfile?.email && (
            <p dir="ltr" className="text-neutral-600">
              {invoice.customerProfile.email}
            </p>
          )}
        </div>

        <div className="space-y-1">
          <p className="font-bold text-neutral-500">
            {t("DELIVERY_SECTION_TITLE")}
          </p>
          <p className="font-semibold">{fullAddress || "—"}</p>
          {invoice.country && (
            <p className="text-neutral-600">{invoice.country}</p>
          )}
          <p className="pt-1 text-neutral-700">
            <span className="font-semibold">{t("PAYMENT_METHOD_LABEL")}: </span>
            {t(`METHOD_${invoice.paymentMethod.toUpperCase()}`)} ·{" "}
            {t(`PAYMENT_${invoice.paymentStatus.toUpperCase()}`)}
          </p>
          {invoice.paymentReference && (
            <p dir="ltr" className="font-mono text-[11px] text-neutral-600">
              {t("PAYMENT_REFERENCE_LABEL")}: {invoice.paymentReference}
            </p>
          )}
        </div>
      </div>

      {/* جدول البنود */}
      <table className="mt-5 w-full border-collapse text-xs">
        <thead>
          <tr className="border-b-2 border-black bg-neutral-100">
            <th className="px-3 py-2 text-start font-bold">
              {t("COLUMN_ITEM")}
            </th>
            <th className="px-3 py-2 text-center font-bold">
              {t("COLUMN_QTY")}
            </th>
            <th className="px-3 py-2 text-end font-bold">
              {t("COLUMN_UNIT_PRICE")} (SYP)
            </th>
            <th className="px-3 py-2 text-end font-bold">
              {t("COLUMN_LINE_TOTAL")} (SYP)
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-neutral-200">
          {invoice.items.map((item) => (
            <tr key={item.id}>
              <td className="px-3 py-2.5">
                <p className="font-semibold">{item.productName}</p>
                {(item.variantName || item.sku) && (
                  <p className="text-[11px] text-neutral-600">
                    {[item.variantName, item.sku].filter(Boolean).join(" · ")}
                  </p>
                )}
              </td>
              <td className="px-3 py-2.5 text-center font-mono tabular-nums">
                {item.quantity}
              </td>
              <td className="px-3 py-2.5 text-end tabular-nums">
                {item.unitPrice.toLocaleString(locale)}
              </td>
              <td className="px-3 py-2.5 text-end font-semibold tabular-nums">
                {item.lineTotal.toLocaleString(locale)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* المجاميع */}
      <div className="mt-6 flex justify-end">
        <div className="w-72 space-y-2 border-t-2 border-black pt-3 text-xs">
          <div className="flex justify-between text-neutral-700">
            <span>{t("PRINT_TOTAL_PIECES")}</span>
            <span className="font-mono tabular-nums">{totalQty}</span>
          </div>
          <div className="flex justify-between text-neutral-700">
            <span>{t("SUBTOTAL_LABEL")}</span>
            <span className="tabular-nums">
              {invoice.subtotalAmount.toLocaleString(locale)} SYP
            </span>
          </div>
          <div className="flex justify-between text-neutral-700">
            <span>{t("DELIVERY_FEE_LABEL")}</span>
            <span className="tabular-nums">
              {invoice.deliveryFee.toLocaleString(locale)} SYP
            </span>
          </div>
          {invoice.discountAmount > 0 && (
            <div className="flex justify-between text-neutral-700">
              <span>{t("DISCOUNT_LABEL")}</span>
              <span className="tabular-nums">
                -{invoice.discountAmount.toLocaleString(locale)} SYP
              </span>
            </div>
          )}
          <div className="flex justify-between border-t border-black pt-2 text-sm font-extrabold">
            <span>{t("TOTAL_LABEL")}</span>
            <span className="tabular-nums">
              {invoice.totalAmount.toLocaleString(locale)} SYP
            </span>
          </div>
        </div>
      </div>

      {invoice.deliveryNotes && (
        <div className="mt-6 rounded border border-neutral-300 bg-neutral-50 p-3 text-xs">
          <span className="font-bold">{t("DELIVERY_NOTES_LABEL")}: </span>
          <span>{invoice.deliveryNotes}</span>
        </div>
      )}
    </div>
  )
}