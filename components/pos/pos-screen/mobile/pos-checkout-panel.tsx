"use client"

import { useEffect, useMemo, useState } from "react"
import { useTranslations } from "next-intl"

import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { PosCustomerCreditSummary } from "@/lib/actions/pos/credit-types"
import { getPosCustomersForCredit } from "@/lib/actions/pos/queries/customers"
import {
  validateCheckoutPayment,
  type CheckoutPaymentState,
} from "@/lib/actions/pos/queries/pos-checkout-state"
import type { PosPaymentMethod } from "@/lib/actions/pos/sales-types"

interface PosCheckoutPanelProps {
  subtotalAmount: number
  isSubmitting: boolean
  serverErrorKey?: string | null
  onConfirm: (state: CheckoutPaymentState) => void
}

export function PosCheckoutPanel({
  subtotalAmount,
  isSubmitting,
  serverErrorKey,
  onConfirm,
}: PosCheckoutPanelProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("POS")

  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash")
  const [search, setSearch] = useState("")
  const [customerState, setCustomerState] = useState<{
    query: string
    items: PosCustomerCreditSummary[]
  }>({ query: "", items: [] })
  const [selectedCustomer, setSelectedCustomer] =
    useState<PosCustomerCreditSummary | null>(null)
  const [paidAmount, setPaidAmount] = useState<number>(0)
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [notes, setNotes] = useState("")

  useEffect(() => {
    if (paymentMethod === "cash") return

    let active = true
    const currentQuery = search

    void (async () => {
      const res = await getPosCustomersForCredit(currentQuery)
      if (!active) return
      if (res.success) {
        setCustomerState({ query: currentQuery, items: res.data })
      }
    })()

    return () => {
      active = false
    }
  }, [paymentMethod, search])

  const loadingCustomers =
    paymentMethod !== "cash" && customerState.query !== search
  const customers = customerState.items

  const safeSubtotal = Math.max(0, Math.round(subtotalAmount))
  const safeDiscount = Math.max(
    0,
    Math.min(safeSubtotal, Math.round(discountAmount))
  )
  const netTotal = Math.max(0, safeSubtotal - safeDiscount)

  const effectivePaidAmount =
    paymentMethod === "cash"
      ? netTotal
      : paymentMethod === "credit"
        ? 0
        : Math.max(0, Math.round(paidAmount))

  const overpaymentAmount =
    paymentMethod === "mixed" ? Math.max(0, effectivePaidAmount - netTotal) : 0

  const paymentState: CheckoutPaymentState = useMemo(
    () => ({
      paymentMethod,
      customer: selectedCustomer,
      paidAmount: effectivePaidAmount,
      discountAmount: safeDiscount,
      notes,
    }),
    [paymentMethod, selectedCustomer, effectivePaidAmount, safeDiscount, notes]
  )

  const validation = useMemo(
    () => validateCheckoutPayment(safeSubtotal, paymentState),
    [safeSubtotal, paymentState]
  )

  const activeErrorKey = validation.blockingReason ?? serverErrorKey ?? null

  return (
    <div className="space-y-3 rounded-xl border p-3">
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: "cash", labelKey: "paymentCash" },
            { id: "credit", labelKey: "paymentCredit" },
            { id: "mixed", labelKey: "paymentMixed" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setPaymentMethod(tab.id)
              if (tab.id === "cash") {
                setPaidAmount(netTotal)
              } else if (tab.id === "credit") {
                setPaidAmount(0)
              }
            }}
            className={`rounded-lg border px-2 py-1.5 text-sm font-medium ${
              paymentMethod === tab.id ? "bg-foreground text-background" : ""
            }`}
          >
            {t(tab.labelKey)}
          </button>
        ))}
      </div>

      {paymentMethod !== "cash" && (
        <div className="space-y-2">
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("customerSearchPlaceholder")}
            className="w-full rounded-lg border px-3 py-1.5 text-sm"
          />

          {loadingCustomers ? (
            <p className="text-xs opacity-70">{t("loadingCustomers")}</p>
          ) : (
            <div className="max-h-36 space-y-1 overflow-y-auto">
              {customers.map((c) => {
                const isOverLimit =
                  c.creditLimit > 0 && c.currentBalance >= c.creditLimit
                return (
                  <button
                    key={c.profileId}
                    type="button"
                    onClick={() => setSelectedCustomer(c)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-start text-xs ${
                      selectedCustomer?.profileId === c.profileId
                        ? "border-foreground font-semibold"
                        : ""
                    }`}
                  >
                    <span>
                      {c.fullName} {c.phone ? `(${c.phone})` : ""}
                    </span>
                    <span>
                      {t("customerBalanceShort", {
                        balance: c.currentBalance.toLocaleString(),
                      })}
                      {c.creditLimit > 0
                        ? ` / ${c.creditLimit.toLocaleString()}`
                        : ""}
                      {c.isCreditBlocked ? ` · ${t("creditBlocked")}` : ""}
                      {isOverLimit ? (
                        <span className="text-destructive">
                          {" · "}
                          {t("creditLimitReached")}
                        </span>
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>
          )}

          {selectedCustomer && (
            <div className="space-y-0.5 rounded-lg bg-muted/50 p-2 text-xs">
              <div>
                {t("selectedCustomerLabel", {
                  name: selectedCustomer.fullName,
                })}
              </div>
              <div>
                {t("outstandingBalanceLabel", {
                  balance: selectedCustomer.currentBalance.toLocaleString(),
                })}
              </div>
              <div>
                {t("creditLimitLabel", {
                  limit:
                    selectedCustomer.creditLimit > 0
                      ? selectedCustomer.creditLimit.toLocaleString()
                      : t("unlimitedCredit"),
                })}
              </div>
              <div>
                {t("invoiceCreditAmountLabel", {
                  amount: validation.creditAmount.toLocaleString(),
                })}
              </div>
              {overpaymentAmount > 0 && (
                <div className="font-medium text-emerald-600 dark:text-emerald-400">
                  {t("debtPaymentLabel", {
                    amount: overpaymentAmount.toLocaleString(),
                  })}
                </div>
              )}
            </div>
          )}

          {paymentMethod === "mixed" && (
            <label className="block space-y-1 text-xs">
              <span>{t("paidCashNowLabel")}</span>
              <input
                type="number"
                min={0}
                value={paidAmount}
                onChange={(e) => setPaidAmount(Number(e.target.value) || 0)}
                className="w-full rounded-lg border px-3 py-1.5 text-sm"
              />
            </label>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2 text-xs">
        <label className="space-y-1">
          <span>{t("discountLabel")}</span>
          <input
            type="number"
            min={0}
            max={safeSubtotal}
            value={discountAmount}
            onChange={(e) => setDiscountAmount(Number(e.target.value) || 0)}
            className="w-full rounded-lg border px-2.5 py-1 text-sm"
          />
        </label>
        <label className="space-y-1">
          <span>{t("notesLabel")}</span>
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t("notesPlaceholder")}
            className="w-full rounded-lg border px-2.5 py-1 text-sm"
          />
        </label>
      </div>

      {activeErrorKey && (
        <p className="text-xs font-medium text-destructive">
          {tErrors(getActionErrorKey(activeErrorKey))}
        </p>
      )}

      <button
        type="button"
        disabled={isSubmitting || !validation.valid || netTotal <= 0}
        onClick={() => onConfirm(paymentState)}
        className="w-full rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground disabled:opacity-50"
      >
        {isSubmitting
          ? t("submittingSale")
          : t("completeSaleWithTotal", { total: netTotal.toLocaleString() })}
      </button>
    </div>
  )
}
