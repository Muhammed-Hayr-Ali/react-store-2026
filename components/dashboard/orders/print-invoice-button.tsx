// المسار: components/dashboard/invoices/print-invoice-button.tsx
"use client"

import * as React from "react"
import { useReactToPrint } from "react-to-print"
import { PrinterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { InvoiceDetails } from "@/lib/actions/orders/order-invoices-types"
import { PrintableInvoice } from "./printable-invoice"

interface PrintInvoiceButtonProps {
  invoice: InvoiceDetails
  label: string
  className?: string
}

export function PrintInvoiceButton({
  invoice,
  label,
  className,
}: PrintInvoiceButtonProps) {
  const printRef = React.useRef<HTMLDivElement>(null)

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Invoice-${invoice.orderNumber}`,
  })

  return (
    <>
      <div className="hidden">
        <PrintableInvoice ref={printRef} invoice={invoice} />
      </div>

      <Button
        type="button"
        size="sm"
        onClick={() => handlePrint()}
        className={
          className ?? "h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
        }
      >
        <PrinterIcon className="size-3.5" />
        <span>{label}</span>
      </Button>
    </>
  )
}
