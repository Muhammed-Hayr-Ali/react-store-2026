// المسار: components/dashboard/invoices/print-pos-invoice-button.tsx
"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { LoaderCircleIcon, PrinterIcon } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import type { PosInvoiceDetails } from "@/lib/actions/invoices/types"
import { printReceipt, type ReceiptData } from "@/components/pos/mobile/receipt" // عدّل المسار إذا كان مختلفاً في مشروعك

interface PrintPosInvoiceButtonProps {
  invoice: PosInvoiceDetails
  label: string
  className?: string
}

function normalizePaymentMethod(
  method: string | null | undefined
): ReceiptData["paymentMethod"] {
  if (method === "credit" || method === "mixed") return method
  return "cash"
}

export function PrintPosInvoiceButton({
  invoice,
  label,
  className,
}: PrintPosInvoiceButtonProps) {
  const t = useTranslations("PosInvoiceDetails")
  const [isPrinting, setIsPrinting] = React.useState(false)

  const handlePrint = async () => {
    if (isPrinting) return
    setIsPrinting(true)

    try {
      const paymentMethod = normalizePaymentMethod(invoice.paymentMethod)
      const subtotal = Number(
        invoice.subtotalAmount ?? invoice.totalAmount ?? 0
      )
      const discount = Number(invoice.discountAmount ?? 0)
      const total = Number(
        invoice.totalAmount ?? Math.max(0, subtotal - discount)
      )
      const paid = Number(
        invoice.paidAmount ?? (paymentMethod === "cash" ? total : 0)
      )
      const creditAmount = Number(
        invoice.creditAmount ?? Math.max(0, total - paid)
      )
      const tendered = Number(invoice.totalAmount ?? paid)
      const debtPayment =
        "debtPayment" in invoice && typeof invoice.debtPayment === "number"
          ? invoice.debtPayment
          : Math.max(0, tendered - paid)
      const change =
        "changeAmount" in invoice && typeof invoice.changeAmount === "number"
          ? invoice.changeAmount
          : Math.max(0, tendered - total)
      const newBalance =
        "customerBalanceAfter" in invoice &&
        typeof invoice.customerBalanceAfter === "number"
          ? invoice.customerBalanceAfter
          : null

      const receiptData: ReceiptData = {
        saleNumber: invoice.saleNumber,
        date: new Date(invoice.createdAt),
        items: invoice.items.map((item) => ({
          name: item.variantName
            ? `${item.productName} - ${item.variantName}`
            : item.productName,
          quantity: Number(item.quantity ?? 0),
          unitPrice: Number(item.unitPrice ?? 0),
          total: Number(item.lineTotal ?? 0),
        })),
        subtotal,
        discount,
        paymentMethod,
        received: paymentMethod === "cash" ? tendered : paid,
        change,
        customerName: invoice.customerName ?? null,
        creditAmount,
        debtPayment,
        newBalance,
      }

      await printReceipt(receiptData)
    } catch (error) {
      console.error("[PrintPosInvoiceButton] thermal print failed:", error)
      toast.error(t("PRINT_ERROR"))
    } finally {
      setIsPrinting(false)
    }
  }

  return (
    <Button
      type="button"
      size="sm"
      disabled={isPrinting}
      onClick={() => void handlePrint()}
      className={className ?? "h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"}
    >
      {isPrinting ? (
        <LoaderCircleIcon className="size-3.5 animate-spin" />
      ) : (
        <PrinterIcon className="size-3.5" />
      )}
      <span>{label}</span>
    </Button>
  )
}
