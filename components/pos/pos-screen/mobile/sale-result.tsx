"use client"

import { Check, X } from "lucide-react"

export interface SaleResult {
  success: boolean
  message: string
}

/** Green check or red cross in the middle of the screen after checkout. */
export function MobileSaleResult({ result }: { result: SaleResult | null }) {
  const Icon = result?.success ? Check : X

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-0 z-70 grid place-items-center"
    >
      {result && (
        <div
          className={`grid size-28 animate-in place-items-center rounded-full text-white shadow-lg duration-300 fade-in zoom-in-50 ${
            result.success ? "bg-emerald-600" : "bg-red-600"
          }`}
        >
          <Icon aria-hidden className="size-16" strokeWidth={3} />
          {/* For screen readers only. */}
          <span className="sr-only">{result.message}</span>
        </div>
      )}
    </div>
  )
}
