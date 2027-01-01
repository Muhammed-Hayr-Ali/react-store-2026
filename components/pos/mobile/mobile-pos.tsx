"use client"

/** Phone and tablet layout: scan or search on top, the order below it. */
import { useEffect, useRef, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  Clock,
  LayoutGrid,
  LockKeyhole,
  Minus,
  Pause,
  Plus,
  Trash2,
} from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import type { PosDailySummaryPayload } from "@/lib/actions/pos/ledger-types"
import { getPosDailySummary } from "@/lib/actions/pos/queries/ledger"
import type { CheckoutPaymentState } from "@/lib/actions/pos/queries/pos-checkout-state"
import type { PosShiftCloseRecord } from "@/lib/actions/pos/shift-types"
import { PosShiftReportsSection } from "@/components/pos/shared/pos-shift-reports-section"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { CartIcon } from "@/components/shared/icons"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty"
import { playErrorBeep, playScanBeep } from "../shared/beep"
import { cartActions, useCheckout, useMoney } from "../shared/hooks"
import {
  barcodeKey,
  findByBarcode,
  isLowStockLine,
  lineTotal,
  normalizeText,
  orderTotal,
  type CartLine,
  type Product,
} from "../shared/logic"
import type { PosController } from "../shared/use-pos-controller"
import { useLongPress } from "../shared/use-long-press"
import { useVariantLabel } from "../shared/use-variant-label"
import { MobileCategoryBar } from "./category-bar"
import { MobileHeldOrders } from "./held-orders"
import { MobileModal } from "./modal"
import { MoneyValue } from "./money-value"
import { MobileNotice } from "./notice"
import { LabelPrintBar } from "./label-print-bar"
import { PosCheckoutPanel, type CheckoutOptions } from "./pos-checkout-panel"
import { preparePrinter, type LabelData } from "./print-label"
import { ProductActionsSheet } from "../shared/product-actions-sheet"
import { MobileProductCard } from "./product-card"
import { QuickAddProductSheet } from "./quick-add-product-sheet"
import { printReceipt, type ReceiptData } from "./receipt"
import { MobileSaleResult, type SaleResult } from "./sale-result"
import { MobileScanner } from "./scanner"
import { MobileSearchBar } from "./search-bar"
import { MobileVariantPicker } from "./variant-picker"

const UNDO_MS = 5000
const SALE_RESULT_MS = 1500
/** مهلة بعد آخر حرف قبل إضافة باركود مطابق. */
const BARCODE_FOUND_MS = 400
/** مهلة أطول قبل الحكم بأن الباركود غير موجود، لمن يكتبه يدوياً. */
const BARCODE_MISSING_MS = 1200
/** أطوال EAN/UPC: ما دونها يُعد بحثاً عادياً. */
const BARCODE_PATTERN = /^\d{8,14}$/
const LONG_PRESS_MS = 500
const POS_BACK_GUARD_KEY = "__pos_back_guard__"
const POS_SCANNER_COOKIE = "marketna_pos_scanner"
const POS_SCANNER_COOKIE_MAX_AGE = 60 * 60 * 24 * 365

const STEP = "size-9 rounded-full bg-background/90"

const CARD_ICON_TOOL =
  "relative size-8 min-[360px]:size-9 rounded-full bg-background/15 text-background hover:bg-background/25 hover:text-background"

const PRODUCT_TINTS = [
  "bg-sky-500/[0.06] dark:bg-sky-400/[0.08]",
  "bg-emerald-500/[0.06] dark:bg-emerald-400/[0.08]",
  "bg-amber-500/[0.07] dark:bg-amber-400/[0.08]",
  "bg-violet-500/[0.06] dark:bg-violet-400/[0.08]",
  "bg-rose-500/[0.06] dark:bg-rose-400/[0.08]",
  "bg-teal-500/[0.06] dark:bg-teal-400/[0.08]",
] as const

/** Deterministic soft tint per product id so items stay distinct without flicker. */
function productTint(id: string): string {
  let hash = 0
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0
  }
  return PRODUCT_TINTS[hash % PRODUCT_TINTS.length]
}

function readScannerCookie(): boolean | null {
  if (typeof document === "undefined") return null
  const match = document.cookie
    .split("; ")
    .find((row) => row.startsWith(`${POS_SCANNER_COOKIE}=`))
  if (!match) return null
  const value = decodeURIComponent(match.split("=")[1] ?? "")
  if (value === "1" || value === "true") return true
  if (value === "0" || value === "false") return false
  return null
}

function writeScannerCookie(enabled: boolean) {
  if (typeof document === "undefined") return
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? "; Secure"
      : ""
  document.cookie = `${POS_SCANNER_COOKIE}=${enabled ? "1" : "0"}; Path=/; Max-Age=${POS_SCANNER_COOKIE_MAX_AGE}; SameSite=Lax${secure}`
}

/** رأس سطر الطلب: الضغط المطول يفتح خيارات المنتج. */
function CartLineHeader({
  onLongPress,
  children,
}: {
  onLongPress: () => void
  children: ReactNode
}) {
  // النقرة العادية لا تفعل شيئاً هنا
  const press = useLongPress(onLongPress, () => {})

  return (
    <div
      {...press}
      className="flex items-start justify-between gap-3 select-none [-webkit-touch-callout:none]"
    >
      {children}
    </div>
  )
}

export interface MobilePosProps {
  pos: PosController
  initialShiftSummary?: PosDailySummaryPayload | null
  initialShiftHistory?: PosShiftCloseRecord[]
}

export function MobilePos({
  pos,
  initialShiftSummary = null,
  initialShiftHistory = [],
}: MobilePosProps) {
  const {
    catalog,
    lines,
    held,
    lastKey,
    notice,
    query,
    setQuery,
    submitSearch,
    searchRef,
    scannerOpen,
    toggleScanner,
    handleScannedCode,
    filter,
    changeFilter,
    visible,
    quantities,
    select,
    prependProduct,
    pickerProduct,
    closePicker,
    pickVariant,
  } = pos
  const router = useRouter()
  const t = useTranslations("POS")
  const dir = useLocale().startsWith("ar") ? "rtl" : "ltr"
  const money = useMoney()
  const variantLabel = useVariantLabel()
  const { submitting, lastError, checkout, resetFailed } = useCheckout(lines)

  const [cameraSupported, setCameraSupported] = useState(true)
  const [productsOpen, setProductsOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [shiftOpen, setShiftOpen] = useState(false)
  const [heldOpen, setHeldOpen] = useState(false)
  const [confirmClear, setConfirmClear] = useState(false)
  const [removed, setRemoved] = useState<CartLine | null>(null)
  const [addScanMode, setAddScanMode] = useState(false)
  const [quickAddState, setQuickAddState] = useState<{
    open: boolean
    barcode: string | null
    editProductId?: string
  }>({ open: false, barcode: null })
  const [actionsProduct, setActionsProduct] = useState<Product | null>(null)
  const [localNotice, setLocalNotice] = useState<{
    text: string
    error: boolean
  } | null>(null)

  const [prevInitialSummary, setPrevInitialSummary] =
    useState(initialShiftSummary)
  const [shiftSummary, setShiftSummary] =
    useState<PosDailySummaryPayload | null>(initialShiftSummary)
  const [loadingShiftSummary, setLoadingShiftSummary] = useState(false)

  if (initialShiftSummary !== prevInitialSummary) {
    setPrevInitialSummary(initialShiftSummary)
    setShiftSummary(initialShiftSummary)
  }

  const [saleResult, setSaleResult] = useState<SaleResult | null>(null)
  const [pendingLabel, setPendingLabel] = useState<LabelData | null>(null)

  const lastLineRef = useRef<HTMLLIElement>(null)
  const localNoticeTimer = useRef<number | undefined>(undefined)
  const longPressTimer = useRef<number | undefined>(undefined)
  const longPressTriggered = useRef(false)
  const guardActiveRef = useRef(false)
  const restoredCookieRef = useRef(false)
  const confirmingRef = useRef(false)
  const shiftFetchSeqRef = useRef(0)

  const total = orderTotal(lines)
  const empty = lines.length === 0
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const hasSearch = query.trim() !== ""
  const effectiveScannerOpen = cameraSupported && scannerOpen
  const searching = !effectiveScannerOpen && hasSearch

  const fetchShiftSummary = (date?: string) => {
    const seq = ++shiftFetchSeqRef.current
    const targetDate = date || new Date().toISOString().slice(0, 10)
    setLoadingShiftSummary(true)

    void getPosDailySummary(targetDate)
      .then((res) => {
        if (shiftFetchSeqRef.current !== seq) return
        if (res.success) setShiftSummary(res.data)
      })
      .finally(() => {
        if (shiftFetchSeqRef.current === seq) setLoadingShiftSummary(false)
      })
  }

  const openShiftSheet = () => {
    setShiftOpen(true)
    fetchShiftSummary(shiftSummary?.date)
  }

  const showLocalNotice = (text: string, error = false) => {
    window.clearTimeout(localNoticeTimer.current)
    setLocalNotice({ text, error })
    localNoticeTimer.current = window.setTimeout(
      () => setLocalNotice(null),
      2500
    )
  }

  useEffect(() => {
    return () => {
      shiftFetchSeqRef.current += 1
      window.clearTimeout(localNoticeTimer.current)
      window.clearTimeout(longPressTimer.current)
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const detectCamera = async () => {
      const supported =
        typeof navigator !== "undefined" &&
        Boolean(navigator.mediaDevices?.getUserMedia)

      if (!supported) {
        if (!cancelled) {
          setCameraSupported(false)
          setAddScanMode(false)
          writeScannerCookie(false)
          if (scannerOpen) toggleScanner()
        }
        return
      }

      if (navigator.permissions?.query) {
        try {
          const status = await navigator.permissions.query({
            name: "camera" as PermissionName,
          })
          if (!cancelled && status.state === "denied") {
            setCameraSupported(false)
            setAddScanMode(false)
            writeScannerCookie(false)
            if (scannerOpen) toggleScanner()
            return
          }
        } catch {
          // بعض المتصفحات لا تدعم استعلام صلاحية الكاميرا مسبقاً
        }
      }

      if (!cancelled && !restoredCookieRef.current) {
        restoredCookieRef.current = true
        const saved = readScannerCookie()
        if (saved === true && !scannerOpen) {
          toggleScanner()
        } else if (saved === false && scannerOpen) {
          toggleScanner()
        }
      }
    }

    void detectCamera()
    return () => {
      cancelled = true
    }
  }, [scannerOpen, toggleScanner])

  useEffect(() => {
    const pushGuard = () => {
      const currentState =
        window.history.state && typeof window.history.state === "object"
          ? (window.history.state as Record<string, unknown>)
          : {}
      window.history.pushState(
        { ...currentState, [POS_BACK_GUARD_KEY]: true },
        "",
        window.location.href
      )
    }

    if (!guardActiveRef.current) {
      pushGuard()
      guardActiveRef.current = true
    }

    const handlePopState = () => {
      if (shiftOpen) {
        setShiftOpen(false)
      } else if (checkoutOpen) {
        setCheckoutOpen(false)
      } else if (quickAddState.open) {
        setQuickAddState({ open: false, barcode: null })
      } else if (actionsProduct) {
        setActionsProduct(null)
      } else if (productsOpen) {
        setProductsOpen(false)
      } else if (heldOpen) {
        setHeldOpen(false)
      } else if (pickerProduct) {
        closePicker()
      }

      pushGuard()
    }

    window.addEventListener("popstate", handlePopState)
    return () => {
      window.removeEventListener("popstate", handlePopState)
    }
  }, [
    actionsProduct,
    checkoutOpen,
    closePicker,
    heldOpen,
    pickerProduct,
    productsOpen,
    quickAddState.open,
    shiftOpen,
  ])

  useEffect(() => {
    lastLineRef.current?.scrollIntoView({ block: "nearest" })
  }, [lastKey, count])

  useEffect(() => {
    if (!removed) return
    const timer = window.setTimeout(() => setRemoved(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [removed])

  useEffect(() => {
    if (!saleResult) return
    const timer = window.setTimeout(() => setSaleResult(null), SALE_RESULT_MS)
    return () => window.clearTimeout(timer)
  }, [saleResult])

  const setQuantity = (line: CartLine, quantity: number) => {
    resetFailed()
    cartActions.setQuantity(line.productId, line.variantId, quantity)
  }

  const undo = () => {
    if (!removed) return
    const current = lines.find((l) => l.key === removed.key)?.quantity ?? 0
    setQuantity(removed, current + removed.quantity)
    setRemoved(null)
  }

  const disableScannerAndPersist = () => {
    setCameraSupported(false)
    setAddScanMode(false)
    writeScannerCookie(false)
    if (scannerOpen) {
      setQuery("")
      toggleScanner()
    }
    window.requestAnimationFrame(() => searchRef.current?.focus())
  }

  const onToggleScanner = () => {
    if (!cameraSupported) {
      disableScannerAndPersist()
      return
    }
    const nextOpen = !scannerOpen
    if (scannerOpen) {
      setQuery("")
      setAddScanMode(false)
    }
    writeScannerCookie(nextOpen)
    toggleScanner()
  }

  const clearLongPressTimer = () => {
    window.clearTimeout(longPressTimer.current)
    longPressTimer.current = undefined
  }

  const handlePlusPointerDown = () => {
    longPressTriggered.current = false
    clearLongPressTimer()
    longPressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true
      setAddScanMode(false)
      setQuickAddState({ open: true, barcode: null })
    }, LONG_PRESS_MS)
  }

  const handlePlusPointerCancel = () => {
    clearLongPressTimer()
    longPressTriggered.current = false
  }

  const handlePlusClick = () => {
    if (longPressTriggered.current) {
      longPressTriggered.current = false
      return
    }
    if (!cameraSupported) {
      setAddScanMode(false)
      setQuickAddState({ open: true, barcode: null })
      return
    }
    const next = !addScanMode
    setAddScanMode(next)
    if (next && !scannerOpen) {
      writeScannerCookie(true)
      toggleScanner()
    }
  }

  const onScanDetected = (code: string) => {
    if (!addScanMode) {
      handleScannedCode(code)
      return
    }

    const normalized = normalizeText(code)
    const key = barcodeKey(normalized)
    if (!key) return

    const existsActive = Boolean(findByBarcode(catalog.products, normalized))
    const existsInactive = catalog.inactive.some(
      (p) => barcodeKey(p.barcode) === key
    )

    setAddScanMode(false)
    if (existsActive || existsInactive) {
      playErrorBeep()
      showLocalNotice(t("NOTICE.ALREADY_EXISTS"), true)
      return
    }

    setQuickAddState({ open: true, barcode: code.trim() })
  }

  /** آخر رمز عولج، حتى لا يتكرر تلقائياً قبل أن يكتب المستخدم شيئاً جديداً */
  const handledCodeRef = useRef("")

  const isBarcode = (code: string) =>
    code.length >= 4 &&
    (BARCODE_PATTERN.test(code) ||
      Boolean(findByBarcode(catalog.products, code)) ||
      catalog.inactive.some((p) => barcodeKey(p.barcode) === barcodeKey(code)))

  /** نفس مسار الكاميرا: صوت القراءة ثم onScanDetected. */
  const scanFromSearch = (code: string) => {
    handledCodeRef.current = code
    playScanBeep()
    setQuery("")
    onScanDetected(code)
  }

  const scanFromSearchRef = useRef(scanFromSearch)
  useEffect(() => {
    scanFromSearchRef.current = scanFromSearch
  })

  // كتابة الباركود أو لصقه دون ضغط زر الإدخال
  useEffect(() => {
    const code = normalizeText(query)
    if (effectiveScannerOpen || code.length < 4) return
    if (code === handledCodeRef.current) return

    const known =
      Boolean(findByBarcode(catalog.products, code)) ||
      catalog.inactive.some((p) => barcodeKey(p.barcode) === barcodeKey(code))
    if (!known && !BARCODE_PATTERN.test(code)) return

    const timer = window.setTimeout(
      () => {
        // ربما عولج بزر الإدخال أثناء المهلة
        if (handledCodeRef.current !== code) scanFromSearchRef.current(code)
      },
      known ? BARCODE_FOUND_MS : BARCODE_MISSING_MS
    )
    return () => window.clearTimeout(timer)
  }, [query, effectiveScannerOpen, catalog.products, catalog.inactive])

  const handleConfirmCheckout = async (
    state: CheckoutPaymentState,
    options: CheckoutOptions
  ) => {
    if (confirmingRef.current) return
    confirmingRef.current = true

    try {
      // نجهز بيانات الفاتورة قبل الحفظ لأن السلة تُفرغ بعده
      const subtotal = total ?? 0
      const net = subtotal - state.discountAmount
      const creditAmount = Math.max(0, net - state.paidAmount)
      const debtPayment =
        state.paymentMethod === "mixed"
          ? Math.max(0, state.paidAmount - net)
          : 0
      const customer = state.paymentMethod === "cash" ? null : state.customer

      const receipt: Omit<ReceiptData, "saleNumber" | "date"> = {
        items: lines.map((line) => ({
          name: line.variant
            ? `${line.product.name} - ${variantLabel(line.product, line.variant)}`
            : line.product.name,
          quantity: line.quantity,
          unitPrice: line.unitPrice ?? 0,
          total: lineTotal(line) ?? 0,
        })),
        subtotal,
        discount: state.discountAmount,
        paymentMethod: state.paymentMethod,
        received: options.received,
        change: options.change,
        customerName: customer?.fullName,
        creditAmount,
        debtPayment,
        newBalance: customer
          ? Math.max(0, customer.currentBalance + creditAmount - debtPayment)
          : null,
      }

      // اختيار الطابعة أول مرة يجب أن يتم قبل انتظار الخادم
      if (options.printReceipt) await preparePrinter()

      const result = await checkout({
        paymentMethod: state.paymentMethod,
        customerProfileId: state.customer?.profileId ?? null,
        paidAmount: state.paidAmount,
        discountAmount: state.discountAmount,
        notes: state.notes.trim() || null,
      })

      if (!result?.success) {
        setSaleResult({ success: false, message: t("CHECKOUT_FAILED") })
        return
      }

      setRemoved(null)
      setCheckoutOpen(false)
      setSaleResult({
        success: true,
        message: t("SALE_COMPLETED", { saleNumber: result.data.saleNumber }),
      })

      if (options.printReceipt) {
        void printReceipt({
          ...receipt,
          saleNumber: result.data.saleNumber,
          date: new Date(),
        })
      }
      fetchShiftSummary(shiftSummary?.date)
      router.refresh()
    } finally {
      confirmingRef.current = false
    }
  }

  const grid = (onPick: (product: Product) => void): ReactNode =>
    visible.length > 0 ? (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {visible.map((product) => (
          <MobileProductCard
            key={product.id}
            product={product}
            inCart={quantities.get(product.id) ?? 0}
            onSelect={onPick}
            onLongPress={setActionsProduct}
          />
        ))}
      </div>
    ) : (
      <Empty className="py-16">
        <EmptyHeader>
          <EmptyDescription>
            {catalog.productsFailed
              ? t("ERRORS.PRODUCTS")
              : hasSearch
                ? t("EMPTY.SEARCH")
                : t("EMPTY.CATALOG")}
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    )

  return (
    <>
      <div
        dir={dir}
        className="flex h-dvh w-full flex-col overflow-hidden bg-background text-start text-foreground"
      >
        <h1 className="sr-only">{t("META_TITLE")}</h1>

        <header className="shrink-0 bg-background/95 p-3 pb-2 backdrop-blur-xs">
          {effectiveScannerOpen ? (
            <MobileScanner
              active={
                !productsOpen &&
                !quickAddState.open &&
                !checkoutOpen &&
                !shiftOpen
              }
              beepOnDetect={!addScanMode}
              onStop={onToggleScanner}
              onDetected={onScanDetected}
            />
          ) : (
            <MobileSearchBar
              inputRef={searchRef}
              value={query}
              scannerOpen={false}
              onToggleScanner={onToggleScanner}
              onChange={(value) => {
                handledCodeRef.current = ""
                setQuery(value)
              }}
              onSubmit={() => {
                const code = normalizeText(query)
                if (!isBarcode(code)) return submitSearch()
                scanFromSearch(code)
                // إن لم يوجد يبقى الرمز محدداً ليستبدله المسح التالي
                window.requestAnimationFrame(() => searchRef.current?.select())
              }}
            />
          )}
        </header>

        <main className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {catalog.productsFailed && (
            <Alert variant="destructive" className="m-3 w-auto">
              <AlertDescription>{t("ERRORS.PRODUCTS")}</AlertDescription>
            </Alert>
          )}
          {searching ? (
            <div className="space-y-3 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-muted-foreground">
                  {t("EMPTY.SEARCH")}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setQuery("")
                    changeFilter({ tab: "all" })
                  }}
                  className="h-9 rounded-full px-3.5 text-xs"
                >
                  {t("ALL_PRODUCTS")}
                </Button>
              </div>
              {grid((product) => {
                select(product)
                setQuery("")
              })}
            </div>
          ) : (
            <>
              <div className="sticky top-0 z-10 bg-background/95 px-3 py-2 backdrop-blur-xs">
                <Card className="h-14 w-full flex-row items-center justify-between gap-2 rounded-full bg-foreground py-0 ps-2 pe-3 text-background shadow-none ring-0 min-[360px]:ps-2.5 min-[360px]:pe-4">
                  <div className="flex shrink-0 items-center gap-0.5 min-[360px]:gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={empty || submitting}
                      aria-label={t("HOLD")}
                      title={t("HOLD")}
                      onClick={() => {
                        setRemoved(null)
                        cartActions.hold()
                      }}
                      className={CARD_ICON_TOOL}
                    >
                      <Pause aria-hidden className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={empty || submitting}
                      aria-label={
                        confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")
                      }
                      title={
                        confirmClear && !empty ? t("CONFIRM_CLEAR") : t("CLEAR")
                      }
                      onBlur={() => setConfirmClear(false)}
                      onClick={() => {
                        if (!confirmClear) return setConfirmClear(true)
                        setConfirmClear(false)
                        setRemoved(null)
                        resetFailed()
                        cartActions.clear()
                      }}
                      className={`${CARD_ICON_TOOL} ${
                        confirmClear && !empty
                          ? "bg-destructive text-white active:bg-destructive/90"
                          : ""
                      }`}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </Button>
                    {held.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={t("HELD_ORDERS")}
                        title={t("HELD_ORDERS")}
                        onClick={() => setHeldOpen(true)}
                        className={CARD_ICON_TOOL}
                      >
                        <Clock aria-hidden className="size-4" />
                        <Badge className="absolute -inset-e-1 -top-1 h-4 min-w-4 bg-background px-1 text-[10px] font-semibold text-foreground tabular-nums">
                          {held.length}
                        </Badge>
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-pressed={cameraSupported && addScanMode}
                      aria-label={t("ADD_PRODUCT_SCAN")}
                      title={t("ADD_PRODUCT_SCAN")}
                      onPointerDown={handlePlusPointerDown}
                      onPointerUp={clearLongPressTimer}
                      onPointerLeave={handlePlusPointerCancel}
                      onPointerCancel={handlePlusPointerCancel}
                      onContextMenu={(e) => e.preventDefault()}
                      onClick={handlePlusClick}
                      className={`touch-none select-none ${
                        cameraSupported && addScanMode
                          ? "relative size-8 rounded-full bg-emerald-600 text-white hover:bg-emerald-500 hover:text-white min-[360px]:size-9"
                          : CARD_ICON_TOOL
                      }`}
                    >
                      <Plus aria-hidden className="size-4" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={submitting}
                      aria-label={t("shiftCloseTitle")}
                      title={t("shiftCloseTitle")}
                      onClick={openShiftSheet}
                      className={CARD_ICON_TOOL}
                    >
                      <LockKeyhole aria-hidden className="size-4" />
                    </Button>
                  </div>
                  <div
                    dir="ltr"
                    aria-label={`${money(total)} / ${count}`}
                    className="inline-flex min-w-0 items-baseline gap-0.5 truncate text-sm leading-none font-bold tabular-nums min-[360px]:text-base min-[390px]:text-3xl sm:text-3xl"
                  >
                    <MoneyValue formatted={money(total)} count={count} />
                  </div>
                </Card>
              </div>

              {empty ? (
                <Empty>
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CartIcon aria-hidden="true" />
                    </EmptyMedia>
                    <EmptyTitle>{t("CART_EMPTY")}</EmptyTitle>
                    <EmptyDescription>{t("CART_EMPTY_HINT")}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ul className="space-y-1.5 px-3 pt-1 pb-3">
                  {[...lines].reverse().map((line) => {
                    const isLast = line.key === lastKey
                    const lowStock = isLowStockLine(line)

                    return (
                      <li
                        key={line.key}
                        ref={isLast ? lastLineRef : undefined}
                        className="scroll-mt-20"
                      >
                        <Card
                          className={`gap-2 rounded-2xl px-3 py-2.5 shadow-none ring-0 ${productTint(line.productId)}`}
                        >
                          <CartLineHeader
                            onLongPress={() => setActionsProduct(line.product)}
                          >
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <bdi className="truncate text-[17px] leading-snug font-semibold">
                                {line.product.name}
                              </bdi>
                              {(line.variant || line.maxQuantity !== null) && (
                                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                  {line.variant && (
                                    <bdi>
                                      {variantLabel(line.product, line.variant)}
                                    </bdi>
                                  )}
                                  {line.maxQuantity !== null && (
                                    <span className="inline-flex items-center gap-1 text-[11px] tabular-nums">
                                      <span className="text-muted-foreground">
                                        {t("STOCK.IN", {
                                          count: line.maxQuantity,
                                        })}
                                      </span>
                                      {lowStock && (
                                        <Badge
                                          variant="destructive"
                                          className="h-4 gap-0.5 px-1.5 text-[10px] font-medium"
                                        >
                                          <AlertTriangle
                                            aria-hidden
                                            className="size-2.5"
                                          />
                                          <span>{t("STOCK.LOW_BADGE")}</span>
                                        </Badge>
                                      )}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex shrink-0 flex-col items-end leading-tight">
                              <MoneyValue
                                formatted={money(lineTotal(line))}
                                className="text-xl font-bold text-foreground tabular-nums"
                              />
                              <span
                                dir="ltr"
                                className="mt-0.5 inline-flex items-baseline gap-1 text-xs text-muted-foreground tabular-nums"
                              >
                                <MoneyValue formatted={money(line.unitPrice)} />
                                <span>× {line.quantity}</span>
                              </span>
                            </div>
                          </CartLineHeader>

                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={t("INCREASE")}
                                disabled={
                                  line.maxQuantity !== null &&
                                  line.quantity >= line.maxQuantity
                                }
                                onClick={() =>
                                  setQuantity(line, line.quantity + 1)
                                }
                                className={STEP}
                              >
                                <Plus aria-hidden className="size-4" />
                              </Button>
                              <span
                                aria-label={t("QUANTITY")}
                                className="min-w-7 text-center text-base font-semibold tabular-nums"
                              >
                                {line.quantity}
                              </span>
                              <Button
                                type="button"
                                variant="outline"
                                size="icon"
                                aria-label={t("DECREASE")}
                                disabled={line.quantity <= 1}
                                onClick={() =>
                                  setQuantity(line, line.quantity - 1)
                                }
                                className={STEP}
                              >
                                <Minus aria-hidden className="size-4" />
                              </Button>
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              aria-label={t("REMOVE")}
                              onClick={() => {
                                setRemoved(line)
                                setQuantity(line, 0)
                              }}
                              className="size-9 rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 aria-hidden className="size-4" />
                            </Button>
                          </div>
                        </Card>
                      </li>
                    )
                  })}
                </ul>
              )}
            </>
          )}
        </main>

        <footer className="shrink-0 space-y-2.5 bg-background/95 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xs">
          {removed && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-2xl bg-muted/60 py-1 ps-3.5 pe-1.5"
            >
              <span className="min-w-0 truncate text-sm">
                {t("REMOVED", { name: removed.product.name })}
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={undo}
                className="h-9 shrink-0 rounded-full px-3.5 text-xs font-semibold text-foreground"
              >
                {t("UNDO")}
              </Button>
            </div>
          )}
          {pendingLabel && (
            <LabelPrintBar
              label={pendingLabel}
              onClose={() => setPendingLabel(null)}
            />
          )}
          {total === null && (
            <Alert variant="destructive">
              <AlertDescription>{t("PRICE_UNAVAILABLE")}</AlertDescription>
            </Alert>
          )}
          <div className="flex h-14 w-full items-center gap-1.5 rounded-full bg-foreground py-1 ps-1 pe-2.5 text-background">
            <Button
              type="button"
              variant="ghost"
              disabled={empty || submitting || total === null}
              onClick={() => {
                resetFailed()
                setCheckoutOpen(true)
              }}
              className="h-full min-w-0 flex-1 justify-start rounded-full px-4 text-base font-semibold text-background hover:bg-background/10 hover:text-background"
            >
              {submitting ? t("CHECKOUT_PENDING") : t("CHECKOUT")}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t("PRODUCTS")}
              title={t("PRODUCTS")}
              onClick={() => {
                setQuery("")
                setProductsOpen(true)
              }}
              className={CARD_ICON_TOOL}
            >
              <LayoutGrid aria-hidden className="size-4" />
            </Button>
          </div>
        </footer>

        <BottomSheet
          open={shiftOpen}
          onOpenChange={(next) => {
            if (!submitting) setShiftOpen(next)
          }}
        >
          <BottomSheetContent dir={dir} aria-describedby={undefined}>
            <BottomSheetHeader className="pt-0">
              <BottomSheetTitle>{t("shiftCloseTitle")}</BottomSheetTitle>
            </BottomSheetHeader>
            <BottomSheetBody className="overflow-y-auto px-3 pt-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {shiftSummary ? (
                <PosShiftReportsSection
                  summary={shiftSummary}
                  initialHistory={initialShiftHistory}
                />
              ) : (
                <p className="py-6 text-center text-sm text-muted-foreground">
                  {loadingShiftSummary
                    ? t("loadingShiftHistory")
                    : t("ERRORS.PRODUCTS")}
                </p>
              )}
            </BottomSheetBody>
          </BottomSheetContent>
        </BottomSheet>

        <BottomSheet
          open={checkoutOpen && total !== null}
          onOpenChange={(next) => {
            if (!next && !submitting) setCheckoutOpen(false)
          }}
        >
          <BottomSheetContent dir={dir} aria-describedby={undefined}>
            <BottomSheetHeader className="pt-0">
              <BottomSheetTitle>{t("CHECKOUT")}</BottomSheetTitle>
            </BottomSheetHeader>
            <BottomSheetBody className="overflow-y-auto px-3 pt-0 pb-[max(1rem,env(safe-area-inset-bottom))]">
              <PosCheckoutPanel
                subtotalAmount={total ?? 0}
                isSubmitting={submitting}
                serverErrorKey={lastError}
                onConfirm={handleConfirmCheckout}
              />
            </BottomSheetBody>
          </BottomSheetContent>
        </BottomSheet>

        <MobileModal
          open={productsOpen}
          onClose={() => setProductsOpen(false)}
          title={t("PRODUCTS")}
        >
          <div className="shrink-0 p-3 pb-2">
            <MobileCategoryBar
              categories={catalog.categories}
              rootCategories={catalog.rootCategories}
              filter={filter}
              hasSearch={hasSearch}
              onClearAll={() => setQuery("")}
              onChange={changeFilter}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 pt-1">
            {grid(select)}
          </div>
          <div className="shrink-0 bg-muted/20 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
            <Button
              type="button"
              onClick={() => setProductsOpen(false)}
              className="h-14 w-full justify-between gap-3 rounded-full px-5 text-base font-semibold"
            >
              <span>
                {t("VIEW_ORDER")} ({count})
              </span>
              <MoneyValue formatted={money(total)} className="tabular-nums" />
            </Button>
          </div>
        </MobileModal>

        <MobileHeldOrders
          open={heldOpen}
          onClose={() => setHeldOpen(false)}
          held={held}
          products={catalog.products}
          disabled={submitting}
          onResume={(id) => {
            setRemoved(null)
            cartActions.resume(id)
            setHeldOpen(false)
          }}
        />
      </div>

      <ProductActionsSheet
        product={actionsProduct}
        lines={lines}
        onClose={() => setActionsProduct(null)}
        onDuplicated={(success) => {
          setActionsProduct(null)
          showLocalNotice(
            t(
              success
                ? "PRODUCT_ACTIONS.DUPLICATED"
                : "PRODUCT_ACTIONS.DUPLICATE_FAILED"
            ),
            !success
          )
          if (success) router.refresh()
        }}
        onEdit={(product) => {
          setActionsProduct(null)
          setQuickAddState({
            open: true,
            barcode: null,
            editProductId: product.id,
          })
        }}
      />

      <QuickAddProductSheet
        key={
          quickAddState.open
            ? (quickAddState.editProductId ??
              quickAddState.barcode ??
              "__no_barcode__")
            : "closed"
        }
        editProductId={quickAddState.editProductId}
        onUpdated={(label) => {
          setPendingLabel(label)
          showLocalNotice(t("QUICK_ADD.UPDATED"), false)
        }}
        open={quickAddState.open}
        barcode={quickAddState.barcode}
        onClose={() => setQuickAddState({ open: false, barcode: null })}
        onCreated={(createdProduct, label) => {
          prependProduct(createdProduct)
          setPendingLabel(label)
          showLocalNotice(t("QUICK_ADD.CREATED"), false)
        }}
      />

      <MobileVariantPicker
        product={pickerProduct}
        lines={lines}
        onClose={closePicker}
        onPick={pickVariant}
      />
      <MobileNotice notice={localNotice ?? notice} />
      <MobileSaleResult result={saleResult} />
    </>
  )
}
