// المسار: components/dashboard/invoices/print-invoice-button.tsx
"use client"

import * as React from "react"
import { PrinterIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

interface PrintInvoiceButtonProps {
  label: string
  className?: string
  onBeforePrint?: () => void
  onAfterPrint?: () => void
}

export function PrintInvoiceButton({
  label,
  className,
  onBeforePrint,
  onAfterPrint,
}: PrintInvoiceButtonProps) {
  const [isPrinting, setIsPrinting] = React.useState(false)

  React.useEffect(() => {
    const handleAfterPrint = () => {
      setIsPrinting(false)
      onAfterPrint?.()
    }

    window.addEventListener("afterprint", handleAfterPrint)
    return () => window.removeEventListener("afterprint", handleAfterPrint)
  }, [onAfterPrint])

  const handlePrint = () => {
    setIsPrinting(true)
    onBeforePrint?.()
    window.requestAnimationFrame(() => {
      window.print()
    })
  }

  return (
    <Button
      type="button"
      size="sm"
      onClick={handlePrint}
      disabled={isPrinting}
      className={className ?? "h-8 gap-1.5 text-xs"}
    >
      <PrinterIcon className="size-3.5" />
      <span>{label}</span>
    </Button>
  )
}
