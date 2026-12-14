"use client"

/**
 * @file components/dashboard/orders/order-review-dialog.tsx
 * @role Stage-driven admin order review dialog (4 admin stages):
 *  1. pending    -> Inline header with amount + payment status, receipt preview with zoom modal
 *  2. confirmed  -> Delivery address & coverage verification
 *  3. processing -> Interactive item picking checklist
 *  4. shipped    -> Thermal receipt printing & dispatch summary
 */

import * as React from "react"
import Image from "next/image"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useReactToPrint } from "react-to-print"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  CheckIcon,
  ClipboardCheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileImageIcon,
  MapPinIcon,
  Maximize2Icon,
  MoreHorizontalIcon,
  PhoneIcon,
  PrinterIcon,
  ReceiptIcon,
  ShoppingBagIcon,
  TruckIcon,
  UserIcon,
  XCircleIcon,
} from "lucide-react"

import {
  getOrderReceiptSignedUrl,
  updateAdminOrderStatus,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  type OrderStatus,
  type OrderWithItems,
  type PaymentStatus,
} from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { SCROLL_AREA } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"
import {
  OrderThermalReceipt,
  type ThermalPaperWidth,
} from "./order-thermal-receipt"

interface OrderReviewDialogProps {
  order: OrderWithItems | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onOrderUpdated: (
    orderId: string,
    status: OrderStatus,
    paymentStatus: PaymentStatus
  ) => void
}

interface PendingChange {
  status: OrderStatus
  paymentStatus: PaymentStatus
  label: string
}

const PAPER_WIDTH_STORAGE_KEY = "orders:thermal-paper-width"

const LIFECYCLE_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
]

const NEXT_ORDER_STATUS_MAP: Partial<
  Record<OrderStatus, { next: OrderStatus; actionKey: string }>
> = {
  pending: { next: "confirmed", actionKey: "ACTION_ACCEPT_ORDER" },
  confirmed: { next: "processing", actionKey: "ACTION_START_PROCESSING" },
  processing: { next: "shipped", actionKey: "ACTION_MARK_SHIPPED" },
}

function readPaperWidth(): ThermalPaperWidth {
  try {
    return window.localStorage.getItem(PAPER_WIDTH_STORAGE_KEY) === "58mm"
      ? "58mm"
      : "80mm"
  } catch {
    return "80mm"
  }
}

export function OrderReviewDialog(props: OrderReviewDialogProps) {
  return (
    <OrderReviewDialogContent key={props.order?.id ?? "closed"} {...props} />
  )
}

function OrderReviewDialogContent({
  order,
  open,
  onOpenChange,
  onOrderUpdated,
}: OrderReviewDialogProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("OrdersManagement")
  const locale = useLocale()
  const format = useFormatter()
  const { hasPermission } = useUser()

  const canUpdateOrder =
    hasPermission(PERMISSIONS.UPDATE_ORDER) ||
    hasPermission(PERMISSIONS.MANAGE_ORDERS)

  const [status, setStatus] = React.useState<OrderStatus>(
    () => order?.status ?? "pending"
  )
  const [viewedStage, setViewedStage] = React.useState<OrderStatus>(
    () => order?.status ?? "pending"
  )
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(
    () => order?.payment_status ?? "pending"
  )
  const [checkedItemIds, setCheckedItemIds] = React.useState<
    Record<string, boolean>
  >({})
  const [receiptState, setReceiptState] = React.useState<{
    path: string
    url: string | null
  } | null>(null)
  const [zoomOpen, setZoomOpen] = React.useState(false)
  const [paperWidth, setPaperWidth] =
    React.useState<ThermalPaperWidth>(readPaperWidth)
  const [pendingChange, setPendingChange] =
    React.useState<PendingChange | null>(null)
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [copiedRef, setCopiedRef] = React.useState(false)

  const receiptPrintRef = React.useRef<HTMLDivElement>(null)
  const handlePrintReceipt = useReactToPrint({
    contentRef: receiptPrintRef,
    documentTitle: order ? `Receipt-${order.order_number}` : "Order-Receipt",
  })

  const receiptPath = order?.payment_receipt_url ?? null

  React.useEffect(() => {
    if (!open || !receiptPath) return

    let active = true
    getOrderReceiptSignedUrl(receiptPath)
      .then((res) => {
        if (!active) return
        setReceiptState({
          path: receiptPath,
          url: res.success ? res.data : null,
        })
      })
      .catch(() => {
        if (active) setReceiptState({ path: receiptPath, url: null })
      })

    return () => {
      active = false
    }
  }, [open, receiptPath])

  if (!order) return null

  const hasPaymentProof = Boolean(
    order.payment_receipt_url || order.payment_reference
  )
  const loadingReceipt =
    Boolean(receiptPath) && receiptState?.path !== receiptPath
  const receiptUrl =
    receiptPath && receiptState?.path === receiptPath ? receiptState.url : null

  const dir = locale === "ar" ? "rtl" : "ltr"
  const separator = locale === "ar" ? "، " : ", "
  const addressLine = [
    order.country,
    order.city,
    order.area,
    order.street_address,
    order.building_details,
  ]
    .filter(Boolean)
    .join(separator)

  const isPaid = paymentStatus === "paid"
  // في حال كان الطلب delivered يعتبر جميع المراحل الأربع السابقة مكتملة
  const currentStepIndex =
    status === "delivered"
      ? LIFECYCLE_STEPS.length
      : LIFECYCLE_STEPS.indexOf(status)
  const nextStep = NEXT_ORDER_STATUS_MAP[status]
  const needsVerification =
    hasPaymentProof && status === "pending" && paymentStatus === "pending"

  const checkedCount = order.items.filter(
    (item) => checkedItemIds[item.id]
  ).length
  const allItemsChecked =
    order.items.length > 0 && checkedCount === order.items.length

  const money = (value: number) =>
    formatOrderAmount(value, order.currency_code, locale)
  const statusLabel = (s: OrderStatus) => t(`STATUS_${s.toUpperCase()}`)
  const paymentLabel = (s: PaymentStatus) =>
    t(`PAYMENT_STATUS_${s.toUpperCase()}`)

  const printableOrder: OrderWithItems = {
    ...order,
    status,
    payment_status: paymentStatus,
  }

  function changePaperWidth(value: string) {
    const width = value as ThermalPaperWidth
    setPaperWidth(width)
    try {
      window.localStorage.setItem(PAPER_WIDTH_STORAGE_KEY, width)
    } catch {
      // التخزين غير متاح
    }
  }

  function toggleItemCheck(itemId: string) {
    setCheckedItemIds((prev) => ({
      ...prev,
      [itemId]: !prev[itemId],
    }))
  }

  async function applyStatusUpdate(
    nextStatus: OrderStatus,
    nextPaymentStatus: PaymentStatus
  ) {
    if (!order || !canUpdateOrder || isUpdating) return

    setIsUpdating(true)
    try {
      const result = await updateAdminOrderStatus({
        order_id: order.id,
        status: nextStatus,
        payment_status: nextPaymentStatus,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setStatus(nextStatus)
      setViewedStage(nextStatus)
      setPaymentStatus(nextPaymentStatus)
      onOrderUpdated(order.id, nextStatus, nextPaymentStatus)
      toast.success(t("ORDER_UPDATED_SUCCESS"))
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsUpdating(false)
    }
  }

  const paymentBadge = (
    <Badge
      variant="outline"
      className={cn(
        "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
        isPaid
          ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
          : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
      )}
    >
      {paymentLabel(paymentStatus)}
    </Badge>
  )

  return (
    <>
      <div className="hidden">
        <OrderThermalReceipt
          ref={receiptPrintRef}
          order={printableOrder}
          paperWidth={paperWidth}
        />
      </div>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          dir={dir}
          className="w-[95vw] gap-0 overflow-hidden p-0 text-start sm:max-w-3xl lg:max-w-4xl"
        >
          {/* 1. الرأس */}
          <DialogHeader className="border-b border-border/60 py-4 ps-6 pe-12 text-start">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <DialogTitle className="font-mono text-base font-semibold">
                  #{order.order_number}
                </DialogTitle>
                <Badge variant="outline" className="text-[11px] font-normal">
                  {t(`PAYMENT_${order.payment_method.toUpperCase()}`)}
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-medium",
                    ORDER_STATUS_STYLES[status]
                  )}
                >
                  {statusLabel(status)}
                </Badge>
              </div>

              <DropdownMenu dir={dir} modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 gap-1.5 px-3 text-xs font-medium"
                  >
                    <PrinterIcon className="size-3.5 text-primary" />
                    <span>{t("PRINT_THERMAL_RECEIPT_BUTTON")}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => handlePrintReceipt()}>
                    <PrinterIcon className="size-3.5" />
                    {t("PRINT_THERMAL_RECEIPT_BUTTON")}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs">
                    {t("PAPER_WIDTH_ARIA")}
                  </DropdownMenuLabel>
                  <DropdownMenuRadioGroup
                    value={paperWidth}
                    onValueChange={changePaperWidth}
                  >
                    <DropdownMenuRadioItem value="80mm">
                      80mm
                    </DropdownMenuRadioItem>
                    <DropdownMenuRadioItem value="58mm">
                      58mm
                    </DropdownMenuRadioItem>
                  </DropdownMenuRadioGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
            <DialogDescription className="text-xs">
              {format.dateTime(new Date(order.created_at), {
                dateStyle: "long",
                timeStyle: "short",
              })}
            </DialogDescription>
          </DialogHeader>

          {/* 2. شريط المراحل التفاعلي (4 مراحل إدارية) */}
          {status !== "cancelled" && (
            <nav
              aria-label={t("REVIEW_TABS_ARIA")}
              className="flex gap-2 border-b border-border/60 bg-muted/20 px-6 py-3"
            >
              {LIFECYCLE_STEPS.map((step, idx) => {
                const isDone = idx < currentStepIndex
                const isCurrent = idx === currentStepIndex
                const isViewed = viewedStage === step
                return (
                  <button
                    key={step}
                    type="button"
                    onClick={() => setViewedStage(step)}
                    className={cn(
                      "min-w-0 flex-1 border-t-[3px] pt-2 text-start text-xs transition-colors",
                      isDone &&
                        "border-emerald-600 text-emerald-700 dark:text-emerald-400",
                      isCurrent &&
                        "border-primary font-semibold text-foreground",
                      !isDone &&
                        !isCurrent &&
                        "border-border text-muted-foreground hover:text-foreground",
                      isViewed && "underline decoration-2 underline-offset-4"
                    )}
                  >
                    <span className="block truncate">
                      {idx + 1}. {statusLabel(step)}
                    </span>
                  </button>
                )
              })}
            </nav>
          )}

          {/* 3. محتوى المرحلة المعروضة */}
          <ScrollArea
            dir={dir}
            className={`*:data-[slot=scroll-area-viewport]:max-h-[calc(92dvh-12.5rem)] *:data-[slot=scroll-area-viewport]:min-h-[360px] ${SCROLL_AREA}`}
          >
            <div className="space-y-4 px-6 py-5">
              {/* المرحلة 1: بانتظار التأكيد -> المبلغ بنفس سطر العنوان + الوصل مع زر تكبير */}
              {viewedStage === "pending" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/30 px-4 py-3">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ReceiptIcon className="size-4 text-primary" />
                      <span>{t("STAGE_PENDING_TITLE")}</span>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-xs text-muted-foreground">
                          {t("EXPECTED_AMOUNT_LABEL")}:
                        </span>
                        <bdi className="text-lg font-bold tracking-tight text-foreground tabular-nums">
                          {money(order.total_amount)}
                        </bdi>
                      </div>
                      {paymentBadge}
                    </div>
                  </div>

                  {order.payment_reference && (
                    <div className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-card px-4 py-2.5 text-xs">
                      <span className="text-muted-foreground">
                        {t("TRANSACTION_REF_LABEL")}
                      </span>
                      <div className="flex items-center gap-2">
                        <code
                          dir="ltr"
                          className="font-mono text-sm font-semibold"
                        >
                          {order.payment_reference}
                        </code>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          aria-label={t("COPY_REF_ARIA")}
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(
                                order.payment_reference ?? ""
                              )
                              setCopiedRef(true)
                              setTimeout(() => setCopiedRef(false), 1800)
                            } catch {
                              toast.error(tErrors("UNEXPECTED_ERROR"))
                            }
                          }}
                          className="size-7"
                        >
                          {copiedRef ? (
                            <CheckIcon className="size-3.5 text-emerald-600" />
                          ) : (
                            <CopyIcon className="size-3.5" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {order.payment_receipt_url ? (
                    loadingReceipt ? (
                      <div className="flex h-60 items-center justify-center rounded-xl bg-muted/30">
                        <Spinner className="size-6" />
                      </div>
                    ) : receiptUrl ? (
                      <div className="relative flex justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/20 p-3">
                        <Image
                          src={receiptUrl}
                          alt="Sham Cash Receipt"
                          width={520}
                          height={640}
                          unoptimized
                          onClick={() => setZoomOpen(true)}
                          className="max-h-72 w-auto cursor-zoom-in rounded-lg object-contain shadow-2xs"
                        />

                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => setZoomOpen(true)}
                          className="absolute inset-e-3 bottom-3 h-8 gap-1.5 border border-border/80 bg-background/90 px-3 text-xs font-medium shadow-xs backdrop-blur-xs hover:bg-background"
                        >
                          <Maximize2Icon className="size-3.5 text-primary" />
                          <span>{t("ZOOM_RECEIPT_BUTTON")}</span>
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                        <FileImageIcon className="size-4" />
                        <span>{t("RECEIPT_UNAVAILABLE")}</span>
                      </div>
                    )
                  ) : (
                    <div className="rounded-xl border border-border/70 bg-muted/20 p-4 text-xs text-muted-foreground">
                      {t("NO_RECEIPT_REQUIRED_NOTE")}
                    </div>
                  )}

                  {canUpdateOrder && !isPaid && !needsVerification && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUpdating}
                      onClick={() => applyStatusUpdate(status, "paid")}
                      className="h-9 w-full gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      <CheckIcon className="size-3.5" />
                      <span>{t("ACTION_CONFIRM_PAID")}</span>
                    </Button>
                  )}
                </div>
              )}

              {/* المرحلة 2: تم التأكيد -> التحقق من العنوان وإمكانية التوصيل */}
              {viewedStage === "confirmed" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <MapPinIcon className="size-4 text-primary" />
                    <span>{t("STAGE_CONFIRMED_TITLE")}</span>
                  </div>

                  <div className="space-y-4 rounded-xl border border-border/70 bg-card p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3.5">
                      <p className="flex items-center gap-2 text-sm font-semibold text-foreground">
                        <UserIcon className="size-4 text-muted-foreground" />
                        <span>{order.customer_name}</span>
                      </p>
                      <a
                        href={`tel:${order.customer_phone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border/70 bg-muted/40 px-3 py-1.5 font-mono text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        <PhoneIcon className="size-3.5 text-primary" />
                        {formatPhoneDisplay(order.customer_phone)}
                      </a>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-xs text-muted-foreground">
                        {t("RECEIPT_ADDRESS_LABEL")}
                      </span>
                      <p className="text-base leading-relaxed font-medium text-foreground">
                        {addressLine}
                      </p>
                    </div>

                    {order.delivery_notes && (
                      <div className="rounded-lg bg-amber-500/10 px-3.5 py-2.5 text-xs text-foreground">
                        <span className="font-semibold">
                          {t("DELIVERY_NOTES_LABEL")}:{" "}
                        </span>
                        {order.delivery_notes}
                      </div>
                    )}
                  </div>

                  {canUpdateOrder && status === "confirmed" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={isUpdating}
                      onClick={() =>
                        setPendingChange({
                          status: "cancelled",
                          paymentStatus,
                          label: statusLabel("cancelled"),
                        })
                      }
                      className="h-9 w-full gap-1.5 border-destructive/30 text-xs font-medium text-destructive hover:bg-destructive/10"
                    >
                      <XCircleIcon className="size-3.5" />
                      <span>{t("ACTION_CANCEL_OUT_OF_RANGE")}</span>
                    </Button>
                  )}
                </div>
              )}

              {/* المرحلة 3: قيد التجهيز -> قائمة المنتجات مع علامة صح (Checklist) */}
              {viewedStage === "processing" && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ClipboardCheckIcon className="size-4 text-primary" />
                      <span>{t("STAGE_PROCESSING_TITLE")}</span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "px-2.5 py-0.5 text-xs tabular-nums",
                        allItemsChecked &&
                          "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                      )}
                    >
                      {checkedCount} / {order.items.length}
                    </Badge>
                  </div>

                  <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
                    {order.items.map((item) => {
                      const isChecked = Boolean(checkedItemIds[item.id])
                      return (
                        <li key={item.id}>
                          <label
                            className={cn(
                              "flex cursor-pointer items-center justify-between gap-3 p-4 text-xs transition-colors select-none hover:bg-muted/30",
                              isChecked && "bg-emerald-500/5"
                            )}
                          >
                            <div className="flex min-w-0 items-center gap-3.5">
                              <Checkbox
                                checked={isChecked}
                                onCheckedChange={() => toggleItemCheck(item.id)}
                              />
                              <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/30">
                                {item.image_url ? (
                                  <Image
                                    src={item.image_url}
                                    alt={item.product_name}
                                    width={48}
                                    height={48}
                                    unoptimized
                                    className="size-full object-cover"
                                  />
                                ) : (
                                  <ShoppingBagIcon className="size-4 text-muted-foreground/60" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p
                                  className={cn(
                                    "truncate text-sm font-medium",
                                    isChecked
                                      ? "text-muted-foreground line-through"
                                      : "text-foreground"
                                  )}
                                >
                                  {item.product_name}
                                </p>
                                {item.variant_name && (
                                  <p className="text-xs text-muted-foreground">
                                    {item.variant_name}
                                  </p>
                                )}
                              </div>
                            </div>

                            <Badge
                              variant={isChecked ? "secondary" : "default"}
                              className="shrink-0 px-3 py-1 font-mono text-sm font-bold tabular-nums"
                            >
                              × {item.quantity}
                            </Badge>
                          </label>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              {/* المرحلة 4: خرج للتوصيل -> طباعة الفاتورة الحرارية لإرفاقها */}
              {viewedStage === "shipped" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <TruckIcon className="size-4 text-primary" />
                    <span>{t("STAGE_SHIPPED_TITLE")}</span>
                  </div>

                  <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-5">
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {t("STAGE_SHIPPED_PRINT_HINT")}
                    </p>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <Button
                        type="button"
                        onClick={() => handlePrintReceipt()}
                        className="h-10 flex-1 gap-2 text-xs font-semibold"
                      >
                        <PrinterIcon className="size-4" />
                        <span>{t("PRINT_THERMAL_RECEIPT_BUTTON")}</span>
                      </Button>

                      <div className="flex overflow-hidden rounded-lg border border-border bg-background p-0.5">
                        {(["80mm", "58mm"] as const).map((w) => (
                          <button
                            key={w}
                            type="button"
                            onClick={() => changePaperWidth(w)}
                            className={cn(
                              "rounded-md px-3 py-1.5 font-mono text-xs transition-colors",
                              paperWidth === w
                                ? "bg-primary font-semibold text-primary-foreground"
                                : "text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {w}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2.5 rounded-xl border border-border/70 bg-card p-4 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {t("RECEIPT_CUSTOMER_LABEL")}
                      </span>
                      <span className="font-semibold">
                        {order.customer_name}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {t("RECEIPT_PHONE_LABEL")}
                      </span>
                      <bdi dir="ltr" className="font-mono font-semibold">
                        {formatPhoneDisplay(order.customer_phone)}
                      </bdi>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">
                        {t("RECEIPT_ADDRESS_LABEL")}
                      </span>
                      <span className="max-w-[65%] text-end font-medium">
                        {addressLine}
                      </span>
                    </div>
                    <div className="flex items-center justify-between border-t border-border/60 pt-2.5">
                      <span className="text-muted-foreground">
                        {t("TOTAL_LABEL")} ({paymentLabel(paymentStatus)})
                      </span>
                      <bdi className="text-base font-bold tabular-nums">
                        {money(order.total_amount)}
                      </bdi>
                    </div>
                  </div>
                </div>
              )}

              {/* عرض احتياطي إذا كان الطلب محوّلاً يدوياً إلى تم التسليم أو ملغي */}
              {(viewedStage === "delivered" || viewedStage === "cancelled") && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-border/70 bg-card">
                    <ul className="divide-y divide-border/60">
                      {order.items.map((item) => (
                        <li
                          key={item.id}
                          className="flex items-center justify-between gap-3 p-3.5 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {item.product_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              <bdi>{money(item.unit_price)}</bdi> ×{" "}
                              {item.quantity}
                            </p>
                          </div>
                          <bdi className="shrink-0 font-semibold tabular-nums">
                            {money(item.line_total)}
                          </bdi>
                        </li>
                      ))}
                    </ul>

                    <div className="space-y-1.5 border-t border-border/60 bg-muted/30 p-3.5 text-xs">
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("SUBTOTAL_LABEL")}</span>
                        <bdi className="tabular-nums">
                          {money(order.subtotal_amount)}
                        </bdi>
                      </div>
                      <div className="flex justify-between text-muted-foreground">
                        <span>{t("DELIVERY_FEE_LABEL")}</span>
                        <bdi className="tabular-nums">
                          {order.delivery_fee > 0
                            ? money(order.delivery_fee)
                            : t("FREE_DELIVERY")}
                        </bdi>
                      </div>
                      <div className="flex justify-between text-sm font-bold">
                        <span>{t("TOTAL_LABEL")}</span>
                        <bdi className="tabular-nums">
                          {money(order.total_amount)}
                        </bdi>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-border/70 bg-card p-4 text-xs">
                    <p className="font-semibold">{order.customer_name}</p>
                    <p className="text-muted-foreground">{addressLine}</p>
                  </div>
                </div>
              )}
            </div>
            <ScrollBar orientation="vertical" className="my-3 w-1.5 p-0" />
          </ScrollArea>

          {/* 4. شريط الإجراءات الثابت في الأسفل */}
          <DialogFooter className="flex-row items-center justify-between gap-2 border-t border-border/60 bg-muted/20 px-6 py-3 sm:justify-between">
            {canUpdateOrder ? (
              <DropdownMenu dir={dir} modal={false}>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isUpdating}
                    aria-label={t("MORE_ACTIONS_ARIA")}
                  >
                    <MoreHorizontalIcon className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="start"
                  side="top"
                  className="max-h-72 overflow-y-auto"
                >
                  <DropdownMenuLabel className="text-xs">
                    {t("CHANGE_STATUS_MANUALLY_ARIA")}
                  </DropdownMenuLabel>
                  {ORDER_STATUSES.filter((s) => s !== status).map((s) => (
                    <DropdownMenuItem
                      key={s}
                      className={cn(
                        "text-xs",
                        s === "cancelled" && "text-destructive"
                      )}
                      onSelect={() =>
                        setPendingChange({
                          status: s,
                          paymentStatus,
                          label: statusLabel(s),
                        })
                      }
                    >
                      {statusLabel(s)}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs">
                    {t("PAYMENT_STATUS_LABEL")}
                  </DropdownMenuLabel>
                  {PAYMENT_STATUSES.filter((s) => s !== paymentStatus).map(
                    (s) => (
                      <DropdownMenuItem
                        key={s}
                        className="text-xs"
                        onSelect={() =>
                          setPendingChange({
                            status,
                            paymentStatus: s,
                            label: paymentLabel(s),
                          })
                        }
                      >
                        {paymentLabel(s)}
                      </DropdownMenuItem>
                    )
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <span />
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="h-9 px-4 text-xs font-medium"
              >
                {t("CLOSE_BUTTON")}
              </Button>

              {canUpdateOrder && nextStep && (
                <Button
                  type="button"
                  disabled={isUpdating}
                  onClick={() =>
                    applyStatusUpdate(
                      nextStep.next,
                      needsVerification ? "paid" : paymentStatus
                    )
                  }
                  className="h-9 gap-1.5 px-4 text-xs font-semibold"
                >
                  {isUpdating ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <CheckCircle2Icon className="size-3.5" />
                  )}
                  <span>
                    {t(
                      needsVerification
                        ? "ACTION_CONFIRM_PAID_AND_ACCEPT"
                        : nextStep.actionKey
                    )}
                  </span>
                </Button>
              )}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* نافذة تكبير صورة الوصل */}
      <Dialog open={zoomOpen} onOpenChange={setZoomOpen}>
        <DialogContent
          dir={dir}
          className="w-[95vw] gap-0 overflow-hidden p-0 text-start sm:max-w-3xl"
        >
          <DialogHeader className="border-b border-border/60 py-3.5 ps-5 pe-12 text-start">
            <DialogTitle className="text-sm font-semibold">
              {t("STAGE_PENDING_TITLE")} — #{order.order_number}
            </DialogTitle>
            <DialogDescription className="text-xs">
              {t("EXPECTED_AMOUNT_LABEL")}:{" "}
              <bdi className="font-bold text-foreground tabular-nums">
                {money(order.total_amount)}
              </bdi>
            </DialogDescription>
          </DialogHeader>

          <div className="flex max-h-[78dvh] items-center justify-center overflow-auto bg-muted/25 p-4">
            {receiptUrl && (
              <Image
                src={receiptUrl}
                alt="Sham Cash Receipt Enlarged"
                width={900}
                height={1200}
                unoptimized
                className="max-h-[72dvh] w-auto rounded-lg object-contain shadow-xs"
              />
            )}
          </div>

          <DialogFooter className="border-t border-border/60 bg-muted/20 px-5 py-3">
            {receiptUrl && (
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 px-3 text-xs"
              >
                <a href={receiptUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLinkIcon className="size-3.5" />
                  <span>{t("OPEN_FULL_RECEIPT")}</span>
                </a>
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              onClick={() => setZoomOpen(false)}
              className="h-8 px-4 text-xs"
            >
              {t("CLOSE_BUTTON")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={pendingChange !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setPendingChange(null)
        }}
      >
        <AlertDialogContent dir={dir}>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("CONFIRM_CHANGE_TITLE")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("CONFIRM_CHANGE_DESCRIPTION", {
                order: order.order_number,
                value: pendingChange?.label ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("BACK_BUTTON")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (!pendingChange) return
                applyStatusUpdate(
                  pendingChange.status,
                  pendingChange.paymentStatus
                )
              }}
            >
              {t("CONFIRM_BUTTON")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}