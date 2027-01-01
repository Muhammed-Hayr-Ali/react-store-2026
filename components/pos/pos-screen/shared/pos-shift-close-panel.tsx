"use client"

import { useState } from "react"
import { useTranslations } from "next-intl"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { PosDailySummaryPayload } from "@/lib/actions/pos/ledger-types"
import { closePosShift } from "@/lib/actions/pos/mutations/shifts"
import type { PosShiftCloseRecord } from "@/lib/actions/pos/shift-types"

interface PosShiftClosePanelProps {
  summary: PosDailySummaryPayload
  onClosed?: (record: PosShiftCloseRecord) => void
  onAlreadyClosed?: () => void
  isClosed?: boolean
  isChecking?: boolean
}

function parseOptionalNonNegativeInt(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed === "") return null
  const num = Number(trimmed)
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num)
}

export function PosShiftClosePanel({
  summary,
  onClosed,
  onAlreadyClosed,
  isClosed = false,
  isChecking = false,
}: PosShiftClosePanelProps) {
  const t = useTranslations("POS")
  const tErrors = useTranslations("ActionErrors")

  // نص وليس رقماً، حتى يمكن تفريغ الحقل
  const [openingCash, setOpeningCash] = useState("")
  const [countedCash, setCountedCash] = useState("")
  const [notes, setNotes] = useState("")
  const [confirming, setConfirming] = useState(false)
  const [saving, setSaving] = useState(false)
  const [errorKey, setErrorKey] = useState<string | null>(null)
  const [lastClose, setLastClose] = useState<PosShiftCloseRecord | null>(null)

  const parsedOpening = parseOptionalNonNegativeInt(openingCash)
  const parsedCounted = parseOptionalNonNegativeInt(countedCash)

  const openingAmount = parsedOpening ?? 0
  const hasOpening = openingCash.trim() === "" || parsedOpening !== null
  const hasCounted = parsedCounted !== null
  const countedAmount = parsedCounted ?? 0

  const expectedCash = openingAmount + summary.netCashDrawerMovement
  const difference = hasCounted ? countedAmount - expectedCash : null
  const locked = isClosed || lastClose?.shiftDate === summary.date
  const canClose =
    !locked && !isChecking && !saving && hasOpening && hasCounted

  async function handleCloseShift() {
    if (!canClose) return
    setErrorKey(null)
    setSaving(true)

    try {
      const res = await closePosShift({
        shiftDate: summary.date,
        openingCashAmount: openingAmount,
        countedCashAmount: countedAmount,
        notes: notes.trim() || undefined,
      })

      if (!res.success) {
        setErrorKey(res.error)
        if (res.error === "SHIFT_ALREADY_CLOSED") onAlreadyClosed?.()
        return
      }

      setLastClose(res.data)
      setNotes("")
      onClosed?.(res.data)
    } catch {
      setErrorKey("DATABASE_ERROR")
    } finally {
      setSaving(false)
      setConfirming(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border p-3 text-xs">
      <div className="flex items-center justify-between font-semibold">
        <span>{t("shiftCloseTitle")}</span>
        <span className="tabular-nums">{summary.date}</span>
      </div>

      <div className="grid grid-cols-2 gap-2 rounded-lg bg-muted/50 p-2.5 tabular-nums">
        <div>{t("shiftSalesCount", { count: summary.salesCount })}</div>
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
            inputMode="numeric"
            min={0}
            value={openingCash}
            disabled={locked || saving}
            onChange={(e) => {
              setOpeningCash(e.target.value)
              setConfirming(false)
            }}
            className="w-full rounded-lg border px-2.5 py-1.5 text-sm tabular-nums"
          />
        </label>
        <label className="space-y-1">
          <span>{t("countedCashLabel")}</span>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            value={countedCash}
            disabled={locked || saving}
            onChange={(e) => {
              setCountedCash(e.target.value)
              setConfirming(false)
            }}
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
        {difference !== null && (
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
        )}
      </div>

      <input
        type="text"
        value={notes}
        disabled={locked || saving}
        onChange={(e) => setNotes(e.target.value)}
        placeholder={t("notesPlaceholder")}
        className="w-full rounded-lg border px-2.5 py-1.5 text-sm"
      />

      {errorKey && (
        <p className="font-medium text-destructive">
          {errorKey === "SHIFT_ALREADY_CLOSED"
            ? t("shiftAlreadyClosed")
            : tErrors(getActionErrorKey(errorKey))}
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

      {locked && !lastClose && !errorKey && (
        <p className="font-medium text-muted-foreground">
          {t("shiftAlreadyClosed")}
        </p>
      )}

      <div className="flex gap-2">
        <button
          type="button"
          disabled={!canClose}
          onClick={() =>
            confirming ? void handleCloseShift() : setConfirming(true)
          }
          className="flex-1 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
        >
          {saving
            ? t("closingShift")
            : confirming
              ? t("confirmCloseShift")
              : t("closeShiftButton")}
        </button>
        {confirming && !saving && (
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="rounded-lg border px-4 py-2 text-sm font-medium"
          >
            {t("cancelCloseShift")}
          </button>
        )}
      </div>
    </div>
  )
}