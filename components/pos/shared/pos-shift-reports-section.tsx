"use client"

import { useEffect, useState } from "react"
import { useTranslations } from "next-intl"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { PosDailySummaryPayload } from "@/lib/actions/pos/ledger-types"
import { getPosShiftCloses } from "@/lib/actions/pos/mutations/shifts"
import type { PosShiftCloseRecord } from "@/lib/actions/pos/shift-types"
import { PosShiftClosePanel } from "./pos-shift-close-panel"

interface PosShiftReportsSectionProps {
  summary: PosDailySummaryPayload
  initialHistory?: PosShiftCloseRecord[]
}

export function PosShiftReportsSection({
  summary,
  initialHistory = [],
}: PosShiftReportsSectionProps) {
  const t = useTranslations("POS")
  const tErrors = useTranslations("ActionErrors")

  const [history, setHistory] = useState<PosShiftCloseRecord[]>(initialHistory)
  const [loading, setLoading] = useState(initialHistory.length === 0)
  const [errorKey, setErrorKey] = useState<string | null>(null)

  async function refreshHistory() {
    setLoading(true)
    setErrorKey(null)
    try {
      const res = await getPosShiftCloses(20)
      if (!res.success) {
        setErrorKey(res.error)
        return
      }
      setHistory(res.data)
    } catch {
      setErrorKey("DATABASE_ERROR")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (initialHistory.length > 0) return

    let cancelled = false

    async function loadInitialHistory() {
      const res = await getPosShiftCloses(20).catch(() => ({
        success: false as const,
        error: "DATABASE_ERROR" as const,
      }))
      if (cancelled) return

      if (!res.success) {
        setErrorKey(res.error)
        setLoading(false)
        return
      }

      setHistory(res.data)
      setLoading(false)
    }

    void loadInitialHistory()

    return () => {
      cancelled = true
    }
  }, [initialHistory.length])

  return (
    <section className="space-y-4">
      <PosShiftClosePanel
        key={summary.date}
        summary={summary}
        isClosed={history.some((item) => item.shiftDate === summary.date)}
        isChecking={loading}
        onAlreadyClosed={() => void refreshHistory()}
        onClosed={(record) => {
          setHistory((prev) => [record, ...prev])
        }}
      />

      <div className="space-y-2 rounded-xl border p-3 text-xs">
        <div className="flex items-center justify-between font-semibold">
          <span>{t("shiftHistoryTitle")}</span>
          <button
            type="button"
            onClick={() => void refreshHistory()}
            disabled={loading}
            className="rounded-md border px-2 py-1 text-[11px] disabled:opacity-50"
          >
            {loading ? t("loadingShiftHistory") : t("refreshShiftHistory")}
          </button>
        </div>

        {errorKey && (
          <p className="font-medium text-destructive">
            {tErrors(getActionErrorKey(errorKey))}
          </p>
        )}

        {!loading && history.length === 0 && (
          <p className="text-muted-foreground">{t("noShiftClosesYet")}</p>
        )}

        <div className="space-y-2">
          {history.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/30 px-3 py-2 tabular-nums"
            >
              <div className="space-y-0.5">
                <div className="font-medium">{item.shiftDate}</div>
                <div className="text-[11px] text-muted-foreground">
                  {t("expectedCashLabel", {
                    amount: item.expectedCashAmount.toLocaleString(),
                  })}{" "}
                  · {t("countedCashLabel")}:{" "}
                  {item.countedCashAmount.toLocaleString()}
                </div>
              </div>
              <div
                className={
                  item.cashDifference === 0
                    ? "font-semibold text-emerald-600"
                    : "font-semibold text-destructive"
                }
              >
                {t("cashDifferenceLabel", {
                  amount: item.cashDifference.toLocaleString(),
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
