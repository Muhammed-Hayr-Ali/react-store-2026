"use client"

/**
 * @file components/dashboard/orders/order-thermal-receipt.tsx
 * @role Printable 80mm / 58mm thermal receipt template for customer orders and delivery details.
 */

import * as React from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import type { OrderWithItems } from "@/lib/actions/orders"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { formatPhoneDisplay } from "@/lib/utils/phone"

export type ThermalPaperWidth = "80mm" | "58mm"

interface OrderThermalReceiptProps {
  order: OrderWithItems
  paperWidth?: ThermalPaperWidth
  storeName?: string
  ref?: React.Ref<HTMLDivElement>
}

export function OrderThermalReceipt({
  order,
  paperWidth = "80mm",
  storeName = "Marketna",
  ref,
}: OrderThermalReceiptProps) {
  const t = useTranslations("OrdersManagement")
  const locale = useLocale()
  const format = useFormatter()
  const dir = locale === "ar" ? "rtl" : "ltr"
  const separator = locale === "ar" ? "، " : ", "

  const fullAddress = [
    order.city,
    order.area,
    order.street_address,
    order.building_details,
  ]
    .filter(Boolean)
    .join(separator)

  const totalQuantity = order.items.reduce(
    (sum, item) => sum + Number(item.quantity),
    0
  )

  return (
    <div
      ref={ref}
      dir={dir}
      style={{ width: paperWidth }}
      className="mx-auto bg-white px-3 py-4 text-black select-none print:m-0 print:px-2 print:py-2"
    >
      <style
        type="text/css"
        media="print"
      >{`@page { size: ${paperWidth} auto; margin: 0; } body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }`}</style>

      {/* ترويسة المتجر ورقم الطلب */}
      <div className="border-b-2 border-dashed border-black pb-2.5 text-center">
        <p className="text-base font-extrabold tracking-tight">{storeName}</p>
        <p className="mt-0.5 text-[11px] font-semibold">
          {t("RECEIPT_DOCUMENT_TITLE")}
        </p>
        <p
          dir="ltr"
          className="mt-1.5 inline-block border border-black px-2 py-0.5 font-mono text-sm font-bold"
        >
          #{order.order_number}
        </p>
        <p className="mt-1 text-[10px]">
          {format.dateTime(new Date(order.created_at), {
            dateStyle: "short",
            timeStyle: "short",
          })}
        </p>
      </div>

      {/* بيانات العميل وعنوان التوصيل */}
      <div className="space-y-1 border-b-2 border-dashed border-black py-2.5 text-[11px] leading-snug">
        <p className="text-xs font-extrabold">
          {t("RECEIPT_DELIVERY_SECTION")}
        </p>
        <div className="flex justify-between gap-2">
          <span className="font-semibold">{t("RECEIPT_CUSTOMER_LABEL")}:</span>
          <span className="text-end font-bold">{order.customer_name}</span>
        </div>
        <div className="flex justify-between gap-2">
          <span className="font-semibold">{t("RECEIPT_PHONE_LABEL")}:</span>
          <bdi dir="ltr" className="font-mono font-bold">
            {formatPhoneDisplay(order.customer_phone)}
          </bdi>
        </div>
        <div className="pt-0.5">
          <span className="font-semibold">{t("RECEIPT_ADDRESS_LABEL")}: </span>
          <span className="font-medium">{fullAddress}</span>
        </div>
        {order.delivery_notes && (
          <div className="mt-1 border border-black/70 p-1.5 text-[10px]">
            <span className="font-bold">{t("DELIVERY_NOTES_LABEL")}: </span>
            <span>{order.delivery_notes}</span>
          </div>
        )}
      </div>

      {/* جدول الأصناف */}
      <div className="border-b-2 border-dashed border-black py-2.5">
        <table className="w-full border-collapse text-[11px]">
          <thead>
            <tr className="border-b border-black text-start font-extrabold">
              <th className="pb-1 text-start">{t("RECEIPT_COL_ITEM")}</th>
              <th className="px-1 pb-1 text-center">{t("RECEIPT_COL_QTY")}</th>
              <th className="pb-1 text-end">{t("RECEIPT_COL_TOTAL")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/25">
            {order.items.map((item) => (
              <tr key={item.id} className="align-top">
                <td className="py-1.5 pe-1">
                  <p className="leading-tight font-semibold">
                    {item.product_name}
                  </p>
                  {item.variant_name && (
                    <p className="text-[10px] text-black/80">
                      {item.variant_name}
                    </p>
                  )}
                </td>
                <td className="px-1 py-1.5 text-center font-mono font-bold tabular-nums">
                  {item.quantity}
                </td>
                <td className="py-1.5 text-end font-semibold whitespace-nowrap tabular-nums">
                  <bdi>
                    {formatOrderAmount(
                      item.line_total,
                      order.currency_code,
                      locale
                    )}
                  </bdi>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* المجاميع */}
      <div className="space-y-1 border-b-2 border-dashed border-black py-2.5 text-[11px]">
        <div className="flex justify-between">
          <span>{t("RECEIPT_TOTAL_PIECES")}</span>
          <span className="font-mono font-bold">{totalQuantity}</span>
        </div>
        <div className="flex justify-between">
          <span>{t("SUBTOTAL_LABEL")}</span>
          <bdi className="font-semibold tabular-nums">
            {formatOrderAmount(
              order.subtotal_amount,
              order.currency_code,
              locale
            )}
          </bdi>
        </div>
        <div className="flex justify-between">
          <span>{t("DELIVERY_FEE_LABEL")}</span>
          <bdi className="font-semibold tabular-nums">
            {order.delivery_fee > 0
              ? formatOrderAmount(
                  order.delivery_fee,
                  order.currency_code,
                  locale
                )
              : t("FREE_DELIVERY")}
          </bdi>
        </div>
        <div className="mt-1 flex items-center justify-between border-t border-black pt-1.5 text-sm font-extrabold">
          <span>{t("TOTAL_LABEL")}</span>
          <bdi className="tabular-nums">
            {formatOrderAmount(order.total_amount, order.currency_code, locale)}
          </bdi>
        </div>
      </div>

      {/* طريقة وحالة الدفع */}
      <div className="space-y-1 pt-2.5 text-center text-[10px]">
        <p className="font-bold">
          {t("RECEIPT_PAYMENT_LINE", {
            method: t(`PAYMENT_${order.payment_method.toUpperCase()}`),
            status: t(`PAYMENT_STATUS_${order.payment_status.toUpperCase()}`),
          })}
        </p>
        {order.payment_reference && (
          <p dir="ltr" className="font-mono text-[10px]">
            Ref: {order.payment_reference}
          </p>
        )}
        <p className="pt-1 text-[10px] font-medium">
          {t("RECEIPT_FOOTER_THANKS")}
        </p>
      </div>
    </div>
  )
}