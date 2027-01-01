"use client"

import { useEffect, useMemo, useState, type FocusEvent } from "react"
import {
  Banknote,
  Check,
  ChevronLeftIcon,
  Clock,
  Layers,
  RefreshCw,
  RotateCcw,
  UserRound,
  X,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { PosCustomerCreditSummary } from "@/lib/actions/pos/credit-types"
import { getPosCustomersForCredit } from "@/lib/actions/pos/queries/customers"
import {
  validateCheckoutPayment,
  type CheckoutPaymentState,
} from "@/lib/actions/pos/queries/pos-checkout-state"
import type { PosPaymentMethod } from "@/lib/actions/pos/sales-types"
import { cn } from "@/lib/utils"
import { preparePosAudio } from "../shared/pos-sounds"

interface PosCheckoutPanelProps {
  subtotalAmount: number
  isSubmitting: boolean
  serverErrorKey?: string | null
  onConfirm: (state: CheckoutPaymentState, options: CheckoutOptions) => void
}

export interface CheckoutOptions {
  printReceipt: boolean
  /** المبلغ المستلم فعلياً من الزبون */
  received: number
  change: number
}

const PRINT_COOKIE = "marketna_pos_print_receipt"

function readPrintCookie(): boolean {
  if (typeof document === "undefined") return false
  return document.cookie.split("; ").includes(`${PRINT_COOKIE}=1`)
}

function writePrintCookie(enabled: boolean) {
  const secure = window.location.protocol === "https:" ? "; Secure" : ""
  document.cookie = `${PRINT_COOKIE}=${enabled ? "1" : "0"}; Path=/; Max-Age=${60 * 60 * 24 * 365}; SameSite=Lax${secure}`
}

const PAYMENT_MODES = [
  { id: "cash", labelKey: "paymentCash", icon: Banknote },
  { id: "credit", labelKey: "paymentCredit", icon: Clock },
  { id: "mixed", labelKey: "paymentMixed", icon: Layers },
] as const

const QUICK_CASH_DENOMINATIONS = [50, 100, 200, 500] as const

function useKeyboardViewportOffset(enabled: boolean) {
  const [offset, setOffset] = useState({ bottom: 0, maxHeightPx: 0 })

  useEffect(() => {
    if (!enabled || typeof window === "undefined") {
      return
    }

    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const keyboardHeight = Math.max(
        0,
        Math.round(window.innerHeight - vv.height - vv.offsetTop)
      )
      const availableHeight = Math.max(240, Math.round(vv.height * 0.9))
      setOffset({
        bottom: keyboardHeight,
        maxHeightPx: keyboardHeight > 0 ? availableHeight : 0,
      })
    }

    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("resize", update)

    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [enabled])

  if (!enabled) return { bottom: 0, maxHeightPx: 0 }
  return offset
}

function scrollFieldIntoView(event: FocusEvent<HTMLInputElement>) {
  const target = event.currentTarget
  window.setTimeout(() => {
    target.scrollIntoView({ behavior: "smooth", block: "center" })
  }, 250)
}

function getCustomerAvatar(
  customer: PosCustomerCreditSummary
): string | undefined {
  return customer.avatar ?? undefined
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "؟"
  if (parts.length === 1) return parts[0].slice(0, 2)
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`
}

function CurrencyAmount({
  amount,
  amountClassName,
  currency = "SYP",
}: {
  amount: number
  amountClassName?: string
  currency?: string
}) {
  return (
    <bdi className="inline-flex items-baseline gap-1.5 tabular-nums">
      <span className={cn("font-bold tracking-tight", amountClassName)}>
        {amount.toLocaleString()}
      </span>
      <span className="text-[0.42em] font-medium tracking-normal opacity-75">
        {currency}
      </span>
    </bdi>
  )
}

export function PosCheckoutPanel({
  subtotalAmount,
  isSubmitting,
  serverErrorKey,
  onConfirm,
}: PosCheckoutPanelProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"

  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>("cash")
  const [search, setSearch] = useState("")
  const [refreshKey, setRefreshKey] = useState(0)
  const [customerPickerOpen, setCustomerPickerOpen] = useState(false)
  const [customerState, setCustomerState] = useState<{
    query: string | null
    refreshKey: number
    items: PosCustomerCreditSummary[]
  }>({ query: null, refreshKey: 0, items: [] })
  const [selectedCustomer, setSelectedCustomer] =
    useState<PosCustomerCreditSummary | null>(null)
  const [mixedPaidInput, setMixedPaidInput] = useState<string>("")
  const [cashTendered, setCashTendered] = useState<string>("")
  const [discountAmount, setDiscountAmount] = useState<number>(0)
  const [notes, setNotes] = useState("")
  const [extrasOpen, setExtrasOpen] = useState(false)
  const [printReceipt, setPrintReceipt] = useState(readPrintCookie)

  const pickerKeyboardOffset = useKeyboardViewportOffset(customerPickerOpen)

  useEffect(() => {
    if (paymentMethod === "cash") return

    let active = true
    const currentQuery = search
    const currentRefreshKey = refreshKey

    void (async () => {
      const res = await getPosCustomersForCredit(currentQuery)
      if (!active) return
      setCustomerState((prev) => ({
        query: currentQuery,
        refreshKey: currentRefreshKey,
        items: res.success ? res.data : prev.items,
      }))
    })()

    return () => {
      active = false
    }
  }, [paymentMethod, search, refreshKey])

  const loadingCustomers =
    paymentMethod !== "cash" &&
    (customerState.query !== search || customerState.refreshKey !== refreshKey)
  const customers = customerState.items

  const safeSubtotal = Math.max(0, Math.round(subtotalAmount))
  const safeDiscount = Math.max(
    0,
    Math.min(safeSubtotal, Math.round(discountAmount))
  )
  const netTotal = Math.max(0, safeSubtotal - safeDiscount)

  const parsedCashTendered =
    cashTendered.trim() === ""
      ? netTotal
      : Math.max(0, Math.round(Number(cashTendered) || 0))
  const isCashBelowTotal =
    paymentMethod === "cash" &&
    cashTendered.trim() !== "" &&
    parsedCashTendered < netTotal
  const isCashMultipleOf5 =
    paymentMethod !== "cash" ||
    cashTendered.trim() === "" ||
    parsedCashTendered % 5 === 0
  const cashChangeAmount =
    paymentMethod === "cash" ? Math.max(0, parsedCashTendered - netTotal) : 0

  const parsedMixedPaid =
    mixedPaidInput.trim() === ""
      ? 0
      : Math.max(0, Math.round(Number(mixedPaidInput) || 0))
  const isMixedMultipleOf5 =
    paymentMethod !== "mixed" ||
    mixedPaidInput.trim() === "" ||
    parsedMixedPaid % 5 === 0

  const effectivePaidAmount =
    paymentMethod === "cash"
      ? netTotal
      : paymentMethod === "credit"
        ? 0
        : parsedMixedPaid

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

  const isCustomerRequiredAndMissing =
    paymentMethod !== "cash" && !selectedCustomer

  const newTotalDebt = selectedCustomer
    ? Math.max(
        0,
        selectedCustomer.currentBalance +
          validation.creditAmount -
          overpaymentAmount
      )
    : 0

  const hasCreditLimit =
    Boolean(selectedCustomer) && (selectedCustomer?.creditLimit ?? 0) > 0
  const creditLimit = selectedCustomer?.creditLimit ?? 0
  const creditRatioPct = hasCreditLimit
    ? Math.round((newTotalDebt / creditLimit) * 100)
    : 0
  const creditBarWidthPct = hasCreditLimit
    ? Math.min(100, Math.max(0, (newTotalDebt / creditLimit) * 100))
    : 0
  const isOverCreditLimit = hasCreditLimit && newTotalDebt > creditLimit
  const isNearCreditLimit =
    hasCreditLimit && !isOverCreditLimit && creditRatioPct >= 80

  const activeErrorKey = validation.blockingReason ?? serverErrorKey ?? null

  const quickCashPresets = useMemo(() => {
    if (netTotal <= 0) return []
    const candidates = [
      netTotal,
      ...QUICK_CASH_DENOMINATIONS.filter((value) => value >= netTotal),
    ]
    return [...new Set(candidates)]
  }, [netTotal])

  const mixedCashPresets = useMemo(() => {
    if (netTotal <= 0) return []
    const candidates = [
      ...QUICK_CASH_DENOMINATIONS.filter((value) => value < netTotal),
      netTotal,
    ]
    return [...new Set(candidates)]
  }, [netTotal])

  const canSubmit =
    !isSubmitting &&
    validation.valid &&
    netTotal > 0 &&
    !isCashBelowTotal &&
    isCashMultipleOf5 &&
    isMixedMultipleOf5 &&
    !isCustomerRequiredAndMissing

  const handleConfirm = () => {
    if (!canSubmit) return
    void preparePosAudio()
    onConfirm(paymentState, {
      printReceipt,
      received:
        paymentMethod === "cash" ? parsedCashTendered : effectivePaidAmount,
      change: cashChangeAmount,
    })
  }

  const activeModeLabel = t(
    PAYMENT_MODES.find((m) => m.id === paymentMethod)?.labelKey ?? "paymentCash"
  )

  return (
    <>
      <div className="space-y-3.5">
        {/* 1. ثلاثة أزرار دائرية تماماً بأيقونة فقط بدون حاوية */}
        <div className="flex items-center justify-center gap-5 py-1">
          {PAYMENT_MODES.map((mode) => {
            const Icon = mode.icon
            const active = paymentMethod === mode.id
            const label = t(mode.labelKey)
            return (
              <button
                key={mode.id}
                type="button"
                aria-pressed={active}
                aria-label={label}
                title={label}
                onClick={() => {
                  setPaymentMethod(mode.id)
                  if (mode.id === "cash") {
                    setMixedPaidInput("")
                    setCashTendered("")
                  } else if (mode.id === "credit") {
                    setMixedPaidInput("")
                  } else if (mode.id === "mixed") {
                    setMixedPaidInput("")
                  }
                }}
                className={cn(
                  "flex size-14 shrink-0 items-center justify-center rounded-full transition-all duration-200 focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
                  active
                    ? "bg-foreground text-background shadow-sm"
                    : "bg-muted/60 text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon aria-hidden="true" className="size-6" />
              </button>
            )
          })}
        </div>

        {/* 2. خط فاصل يظهر أسفله نوع البيع */}
        <div className="flex items-center justify-between border-t border-border/50 px-1 pt-3">
          <span className="text-xs text-muted-foreground">
            {t("paymentMethodLabel")}
          </span>
          <span className="text-sm font-semibold text-foreground">
            {activeModeLabel}
          </span>
        </div>

        <button
          type="button"
          role="checkbox"
          aria-checked={printReceipt}
          onClick={() => {
            writePrintCookie(!printReceipt)
            setPrintReceipt(!printReceipt)
          }}
          className="flex min-h-11 w-full items-center gap-3 rounded-full bg-muted/40 px-3 text-start text-[13px] font-medium focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none"
        >
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors",
              printReceipt
                ? "border-foreground bg-foreground text-background"
                : "border-muted-foreground/40"
            )}
          >
            {printReceipt && <Check aria-hidden="true" className="size-4" />}
          </span>
          {t("printReceipt")}
        </button>

        {/* 3. تفاصيل الدفع النقدي */}
        {paymentMethod === "cash" && (
          <div className="space-y-3 border-t border-border/50 pt-3">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <span className="text-[13px] font-medium text-muted-foreground">
                {t("AMOUNT_DUE")}
              </span>
              <CurrencyAmount amount={netTotal} amountClassName="text-4xl" />
            </div>

            <div className="space-y-1.5 px-1">
              <div className="flex items-center justify-between gap-2">
                <Label
                  htmlFor="pos-cash-tendered"
                  className="text-[12.5px] font-medium text-foreground/85"
                >
                  {t("paidCashNowLabel")}
                </Label>
                {cashTendered.trim() !== "" && (
                  <button
                    type="button"
                    onClick={() => setCashTendered("")}
                    className="inline-flex items-center gap-1 rounded-full bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <RotateCcw aria-hidden="true" className="size-3" />
                    <CurrencyAmount
                      amount={netTotal}
                      amountClassName="text-[11px]"
                    />
                  </button>
                )}
              </div>
              <Input
                id="pos-cash-tendered"
                type="number"
                inputMode="numeric"
                min={netTotal}
                step={5}
                value={cashTendered}
                placeholder={netTotal.toLocaleString()}
                onFocus={scrollFieldIntoView}
                onChange={(e) => setCashTendered(e.target.value)}
                className={cn(
                  "h-12 rounded-full border-border/60 bg-muted/40 px-4 text-center text-lg font-semibold tabular-nums",
                  (isCashBelowTotal || !isCashMultipleOf5) &&
                    "border-destructive focus-visible:ring-destructive"
                )}
              />
              {isCashBelowTotal && (
                <p className="text-center text-xs font-medium text-destructive">
                  <CurrencyAmount amount={netTotal} amountClassName="text-xs" />
                </p>
              )}
              {!isCashMultipleOf5 && (
                <p className="text-center text-xs font-medium text-destructive">
                  {t("paidAmountMustEndWith0Or5")}
                </p>
              )}
            </div>

            {quickCashPresets.length > 0 && (
              <div className="flex flex-wrap justify-center gap-1.5 px-1">
                {quickCashPresets.map((preset) => {
                  const selected =
                    parsedCashTendered === preset && cashTendered.trim() !== ""
                  return (
                    <button
                      key={preset}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setCashTendered(String(preset))}
                      className={cn(
                        "h-8 rounded-full px-3.5 text-xs font-medium transition-all duration-200",
                        selected
                          ? "bg-foreground text-background shadow-2xs"
                          : "bg-muted/60 text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <CurrencyAmount
                        amount={preset}
                        amountClassName="text-xs"
                      />
                    </button>
                  )
                })}
              </div>
            )}

            {/* حاوية المرتجع ظاهرة دائماً لمنع قفز الواجهة */}
            <div
              className={cn(
                "flex items-center justify-between rounded-full px-4 py-2.5 transition-colors duration-200",
                cashChangeAmount > 0
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                  : "bg-muted/40 text-muted-foreground"
              )}
            >
              <span className="text-[13px] font-medium">{t("CHANGE")}</span>
              <CurrencyAmount
                amount={cashChangeAmount}
                amountClassName={cn(
                  "text-2xl transition-opacity duration-200",
                  cashChangeAmount === 0 && "opacity-60"
                )}
              />
            </div>
          </div>
        )}

        {/* 4. الآجل والمختلط */}
        {paymentMethod !== "cash" && (
          <div className="space-y-3 border-t border-border/50 pt-3">
            <div className="flex items-baseline justify-between gap-3 px-1">
              <span className="text-[13px] font-medium text-muted-foreground">
                {t("AMOUNT_DUE")}
              </span>
              <CurrencyAmount amount={netTotal} amountClassName="text-4xl" />
            </div>

            {/* زر اختيار الزبون + زر التحديث + زر المسح */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCustomerPickerOpen(true)}
                  className={cn(
                    "group flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 rounded-2xl border px-3 py-2 text-start transition-colors focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:outline-none",
                    selectedCustomer
                      ? "border-border bg-muted/40"
                      : "border-dashed border-border/80 bg-muted/25 hover:bg-muted/50"
                  )}
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar className="size-10 shrink-0 ring-1 ring-border/60">
                      {selectedCustomer && (
                        <AvatarImage
                          src={getCustomerAvatar(selectedCustomer)}
                          alt={selectedCustomer.fullName}
                          className="object-cover"
                        />
                      )}
                      <AvatarFallback className="bg-background text-xs font-semibold text-muted-foreground">
                        {selectedCustomer ? (
                          getInitials(selectedCustomer.fullName)
                        ) : (
                          <UserRound aria-hidden="true" className="size-4" />
                        )}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {selectedCustomer
                          ? selectedCustomer.fullName
                          : t("customerSearchPlaceholder")}
                      </p>
                      {selectedCustomer ? (
                        <p className="truncate text-xs text-muted-foreground tabular-nums">
                          {selectedCustomer.phone
                            ? `${selectedCustomer.phone} · `
                            : ""}
                          {selectedCustomer.currentBalance < 0
                            ? t("customerCreditShort", {
                                balance: Math.abs(
                                  selectedCustomer.currentBalance
                                ).toLocaleString(),
                              })
                            : t("customerBalanceShort", {
                                balance:
                                  selectedCustomer.currentBalance.toLocaleString(),
                              })}
                        </p>
                      ) : (
                        <p className="truncate text-xs text-muted-foreground">
                          {loadingCustomers
                            ? t("loadingCustomers")
                            : `${customers.length}`}
                        </p>
                      )}
                    </div>
                  </div>
                  <ChevronLeftIcon
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted-foreground/60 ltr:rotate-180"
                  />
                </button>

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={loadingCustomers}
                  aria-label={t("refreshCustomers")}
                  title={t("refreshCustomers")}
                  onClick={() => setRefreshKey((prev) => prev + 1)}
                  className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <RefreshCw
                    aria-hidden="true"
                    className={cn("size-4", loadingCustomers && "animate-spin")}
                  />
                </Button>

                {selectedCustomer && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("CLEAR")}
                    onClick={() => setSelectedCustomer(null)}
                    className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </Button>
                )}
              </div>
            </div>

            {selectedCustomer && (
              <div className="space-y-2.5 rounded-2xl bg-muted/50 px-4 py-3">
                <div className="flex items-center justify-between gap-4">
                  {/* الجهة الأولى: الرصيد الحالي، السقف، الآجل */}
                  <div className="min-w-0 space-y-1 text-[12.5px]">
                    <div className="text-muted-foreground tabular-nums">
                      {selectedCustomer.currentBalance < 0
                        ? t("customerCreditShort", {
                            balance: Math.abs(
                              selectedCustomer.currentBalance
                            ).toLocaleString(),
                          })
                        : t("outstandingBalanceLabel", {
                            balance:
                              selectedCustomer.currentBalance.toLocaleString(),
                          })}
                    </div>
                    <div className="text-muted-foreground tabular-nums">
                      {selectedCustomer.creditLimit > 0
                        ? t("creditLimitLabel", {
                            limit: selectedCustomer.creditLimit.toLocaleString(),
                          })
                        : t("creditDisabled")}
                    </div>
                    <div className="font-medium text-foreground tabular-nums">
                      {t("invoiceCreditAmountLabel", {
                        amount: validation.creditAmount.toLocaleString(),
                      })}
                    </div>
                    {overpaymentAmount > 0 && (
                      <div className="font-medium text-emerald-600 tabular-nums dark:text-emerald-400">
                        {t("debtPaymentLabel", {
                          amount: overpaymentAmount.toLocaleString(),
                        })}
                      </div>
                    )}
                  </div>

                  {/* الجهة المقابلة: المبلغ الكلي الجديد للدين */}
                  <div className="flex shrink-0 flex-col items-end justify-center gap-0.5 text-end">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {t("newTotalDebtLabel")}
                    </span>
                    <CurrencyAmount
                      amount={newTotalDebt}
                      amountClassName={cn(
                        "text-2xl",
                        isOverCreditLimit
                          ? "text-destructive"
                          : "text-foreground"
                      )}
                    />
                  </div>
                </div>

                {/* خط النسبة للسقف */}
                {hasCreditLimit && (
                  <div className="space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-[11px] text-muted-foreground tabular-nums">
                      <span>
                        {t("creditLimitLabel", {
                          limit: creditLimit.toLocaleString(),
                        })}
                      </span>
                      <span
                        className={cn(
                          "font-semibold",
                          isOverCreditLimit
                            ? "text-destructive"
                            : isNearCreditLimit
                              ? "text-amber-600 dark:text-amber-400"
                              : "text-foreground/80"
                        )}
                      >
                        {creditRatioPct}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-border/70">
                      <div
                        style={{ width: `${creditBarWidthPct}%` }}
                        className={cn(
                          "h-full rounded-full transition-all duration-200",
                          isOverCreditLimit
                            ? "bg-destructive"
                            : isNearCreditLimit
                              ? "bg-amber-500"
                              : "bg-foreground"
                        )}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {paymentMethod === "mixed" && (
              <div className="space-y-2 px-1">
                <div className="flex items-center justify-between gap-2">
                  <Label
                    htmlFor="pos-mixed-paid"
                    className="text-[12.5px] font-medium text-foreground/85"
                  >
                    {t("paidCashNowLabel")}
                  </Label>
                  {mixedPaidInput.trim() !== "" && (
                    <button
                      type="button"
                      onClick={() => setMixedPaidInput("")}
                      className="inline-flex items-center gap-1 rounded-full bg-muted/60 px-2.5 py-0.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <RotateCcw aria-hidden="true" className="size-3" />
                      <span>0</span>
                    </button>
                  )}
                </div>
                <Input
                  id="pos-mixed-paid"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  step={5}
                  value={mixedPaidInput}
                  placeholder="0"
                  onFocus={scrollFieldIntoView}
                  onChange={(e) => setMixedPaidInput(e.target.value)}
                  className={cn(
                    "h-11 rounded-full border-border/60 bg-muted/40 px-4 text-center text-base font-semibold tabular-nums",
                    !isMixedMultipleOf5 &&
                      "border-destructive focus-visible:ring-destructive"
                  )}
                />
                {!isMixedMultipleOf5 && (
                  <p className="text-center text-xs font-medium text-destructive">
                    {t("paidAmountMustEndWith0Or5")}
                  </p>
                )}

                {mixedCashPresets.length > 0 && (
                  <div className="flex flex-wrap justify-center gap-1.5 pt-0.5">
                    {mixedCashPresets.map((preset) => {
                      const selected =
                        mixedPaidInput.trim() !== "" &&
                        parsedMixedPaid === preset
                      return (
                        <button
                          key={preset}
                          type="button"
                          aria-pressed={selected}
                          onClick={() => setMixedPaidInput(String(preset))}
                          className={cn(
                            "h-8 rounded-full px-3.5 text-xs font-medium transition-all duration-200",
                            selected
                              ? "bg-foreground text-background shadow-2xs"
                              : "bg-muted/60 text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <CurrencyAmount
                            amount={preset}
                            amountClassName="text-xs"
                          />
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. الخصم والملاحظات */}
        <div className="border-t border-border/50 pt-2">
          <button
            type="button"
            onClick={() => setExtrasOpen((prev) => !prev)}
            className="group flex min-h-10 w-full items-center justify-between rounded-full px-3 text-[13px] font-medium text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground"
          >
            <span>
              {t("discountLabel")} / {t("notesLabel")}
              {safeDiscount > 0 ? ` · ${safeDiscount.toLocaleString()}` : ""}
            </span>
            <ChevronLeftIcon
              aria-hidden="true"
              className={cn(
                "size-4 text-muted-foreground/60 transition-transform duration-200 ltr:rotate-180",
                extrasOpen && "-rotate-90 ltr:rotate-90"
              )}
            />
          </button>

          {extrasOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2 px-1 text-xs">
              <div className="space-y-1">
                <Label
                  htmlFor="pos-discount"
                  className="text-[12px] text-muted-foreground"
                >
                  {t("discountLabel")}
                </Label>
                <Input
                  id="pos-discount"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={safeSubtotal}
                  value={discountAmount}
                  onFocus={scrollFieldIntoView}
                  onChange={(e) =>
                    setDiscountAmount(Number(e.target.value) || 0)
                  }
                  className="h-10 rounded-full border-border/60 bg-muted/40 px-3 text-center text-sm tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label
                  htmlFor="pos-notes"
                  className="text-[12px] text-muted-foreground"
                >
                  {t("notesLabel")}
                </Label>
                <Input
                  id="pos-notes"
                  type="text"
                  value={notes}
                  onFocus={scrollFieldIntoView}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("notesPlaceholder")}
                  className="h-10 rounded-full border-border/60 bg-muted/40 px-3 text-sm"
                />
              </div>
            </div>
          )}
        </div>

        {activeErrorKey && (
          <p className="px-2 text-xs font-medium text-destructive">
            {tErrors(getActionErrorKey(activeErrorKey))}
          </p>
        )}

        <div className="border-t border-border/50 pt-3">
          <Button
            type="button"
            disabled={!canSubmit}
            onClick={handleConfirm}
            className="h-13 w-full rounded-full text-[15px] font-semibold"
          >
            {isSubmitting ? (
              t("submittingSale")
            ) : (
              <span className="inline-flex items-baseline gap-1.5">
                <span>{t("CHECKOUT")}</span>
                <CurrencyAmount amount={netTotal} amountClassName="text-base" />
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* نافذة اختيار الزبون مع البطاقات والصور فوق لوحة المفاتيح */}
      <BottomSheet
        open={customerPickerOpen}
        onOpenChange={setCustomerPickerOpen}
      >
        <BottomSheetContent
          dir={dir}
          aria-describedby={undefined}
          style={{
            bottom: pickerKeyboardOffset.bottom,
            ...(pickerKeyboardOffset.maxHeightPx > 0
              ? { maxHeight: `${pickerKeyboardOffset.maxHeightPx}px` }
              : {}),
          }}
          className="z-[100] flex max-h-[82dvh] flex-col overflow-hidden transition-[bottom] duration-150"
        >
          <BottomSheetHeader className="shrink-0 pt-0">
            <BottomSheetTitle>
              {t("customerSearchPlaceholder")}
            </BottomSheetTitle>
          </BottomSheetHeader>
          <BottomSheetBody className="flex min-h-0 flex-1 flex-col gap-3 px-3 pt-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex shrink-0 items-center gap-2">
              <Input
                type="search"
                value={search}
                onFocus={scrollFieldIntoView}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t("customerSearchPlaceholder")}
                className="h-11 min-w-0 flex-1 rounded-full border-border/60 bg-muted/40 px-4 text-sm"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={loadingCustomers}
                aria-label={t("refreshCustomers")}
                title={t("refreshCustomers")}
                onClick={() => setRefreshKey((prev) => prev + 1)}
                className="size-11 shrink-0 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn("size-4", loadingCustomers && "animate-spin")}
                />
              </Button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {loadingCustomers ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("loadingCustomers")}
                </p>
              ) : customers.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  {t("EMPTY.SEARCH")}
                </p>
              ) : (
                <div className="space-y-2 pb-2">
                  {customers.map((c) => {
                    const isOverLimit =
                      (c.creditLimit > 0 && c.currentBalance > c.creditLimit) ||
                      (c.creditLimit === 0 && c.currentBalance > 0)
                    const isSelected =
                      selectedCustomer?.profileId === c.profileId

                    return (
                      <button
                        key={c.profileId}
                        type="button"
                        onClick={() => {
                          setSelectedCustomer(c)
                          setCustomerPickerOpen(false)
                        }}
                        className={cn(
                          "flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition-colors",
                          isSelected
                            ? "border-foreground bg-foreground/5"
                            : "border-border/60 bg-card hover:bg-muted/50"
                        )}
                      >
                        <Avatar className="size-11 shrink-0 ring-1 ring-border/60">
                          <AvatarImage
                            src={getCustomerAvatar(c)}
                            alt={c.fullName}
                            className="object-cover"
                          />
                          <AvatarFallback className="bg-primary/10 text-xs font-semibold text-primary">
                            {getInitials(c.fullName)}
                          </AvatarFallback>
                        </Avatar>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-sm font-semibold text-foreground">
                              {c.fullName}
                            </span>
                            <span className="shrink-0 text-xs font-bold text-foreground tabular-nums">
                              {c.currentBalance < 0
                                ? `+${Math.abs(c.currentBalance).toLocaleString()}`
                                : c.currentBalance.toLocaleString()}
                              {c.creditLimit > 0
                                ? ` / ${c.creditLimit.toLocaleString()}`
                                : ""}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-muted-foreground">
                            <span dir="ltr" className="truncate tabular-nums">
                              {c.phone || "—"}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {c.isCreditBlocked && (
                                <span className="rounded-full bg-destructive/10 px-2 py-0.5 text-[10px] font-medium text-destructive">
                                  {t("creditBlocked")}
                                </span>
                              )}
                              {isOverLimit && (
                                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-400">
                                  {t("creditLimitReached")}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    </>
  )
}