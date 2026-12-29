"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"

import { getActionErrorKey } from "@/lib/actions/error-keys"
 import { closePosShift } from "@/lib/actions/pos/mutations/shifts"
import type { PosShiftCloseRecord } from "@/lib/actions/pos/shift-types"
import { PosDailySummaryPayload } from "@/lib/actions/pos/ledger-types"

interface PosShiftClosePanelProps {
  summary: PosDailySummaryPayload
  onClosed?: (record: PosShiftCloseRecord) => void
}

export function PosShiftClosePanel({
  summary,
  onClosed,
}: PosShiftClosePanelProps) {
  const t = useTranslations("POS")
  const tErrors = useTranslations("ActionErrors")

  const [openingCash, setOpeningCash] = useState<number>(0)
  const [countedCash, setCountedCash] = useState<number>(0)
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [lastClose, setLastClose] = useState<PosShiftCloseRecord | null>(null)

  const expectedCash =
    Math.max(0, Math.round(openingCash)) + summary.netCashDrawerMovement
  const difference = Math.max(0, Math.round(countedCash)) - expectedCash

  async function handleCloseShift() {
    setErrorKey(null)
    setSaving(true)

    const res = await closePosShift({
      shiftDate: summary.date,
      openingCashAmount: openingCash,
      countedCashAmount: countedCash,
      notes,
    })

    setSaving(false)

    if (!res.success) {
      setErrorKey(res.error)
      return
    }

    setLastClose(res.data)
    setNotes("")
    onClosed?.(res.data)
  }

  return (
    <div className="space-y-3 rounded-xl border p-3 text-xs">
      <div className="flex items-center justify-between font-semibold">
        <span>{t("shiftCloseTitle")}</span>
        <span className="tabular-nums">{summary.date}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2.5 tabular-nums">
        <div>
          {t("shiftSalesCount", { count: summary.salesCount })}
        </div>
        <div>
          {t("shiftNetSales", {
            amount: summary.netSalesAmount.toLocaleString(),
          })}
        </div>
        <div>
          {t("shiftCashCollected", {
            amount: summary.cashSalesCollected.toLocaleString(),
          })}
        </div>
        <div>
          {t("shiftCreditCreated", {
            amount: summary.creditSalesCreated.toLocaleString(),
          })}
        </div>
        <div>
          {t("shiftCreditPayments", {
            amount: summary.creditPaymentsCollected.toLocaleString(),
          })}
        </div>
        <div>
          {t("shiftCashRefunds", {
            amount: summary.cashRefundsIssued.toLocaleString(),
          })}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span>{t("openingCashLabel")}</span>
          <input
            type="number"
            min={0}
            value={openingCash}
            onChange={(e) => setOpeningCash(Number(e.target.value) || 0)}
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm tabular-nums"
          />
        </label>
        <label className="space-y-1">
          <span>{t("countedCashLabel")}</span>
          <input
            type="number"
            min={0}
            value={countedCash}
            onChange={(e) => setCountedCash(Number(e.target.value) || 0)}
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm tabular-nums"
          />
        </label>
      </div>

      <div className="flex items-center justify-between rounded-lg border px-2.5 py-2 tabular-nums">
        <span>
          {t("expectedCashLabel", {
            amount: expectedCash.toLocaleString(),
          })}
        </span>
        <span
          className={
            difference === 0
              ? "font-semibold text-emerald-600"
              : "font-semibold text-destructive"
          }
        >
          {t("cashDifferenceLabel", {
            amount: difference.toLocaleString(),
          })}
        </span>
      </div>

      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t("notesPlaceholder")}
        className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
      />

      {errorKey && (
        <p className="font-medium text-destructive">
          {tErrors(getActionErrorKey(errorKey))}
        </p>
      )}

      {lastClose && (
        <p className="font-medium text-emerald-600">
          {t("shiftClosedFeedback", {
            date: lastClose.shiftDate,
            diff: lastClose.cashDifference.toLocaleString(),
          })}
        </p>
      )}

      <button
        type="button"
        disabled={saving}
        onClick={handleCloseShift}
        className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {saving ? t("closingShift") : t("closeShiftButton")}
      </button>
    </div>
  )
}