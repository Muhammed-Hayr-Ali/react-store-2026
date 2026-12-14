"use client"

/**
 * @file components/dashboard/orders/order-review-dialog.tsx
 * @role Tabbed admin order review dialog with lifecycle progress bar, one-click status progression, inline receipt verification tab, and thermal printing.
 */

import * as React from "react"
import Image from "next/image"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useReactToPrint } from "react-to-print"
import { toast } from "sonner"
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  ClipboardListIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileImageIcon,
  MapPinIcon,
  PackageIcon,
  PhoneIcon,
  PrinterIcon,
  ReceiptIcon,
  ShoppingBagIcon,
  UserIcon,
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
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

type ReviewTab = "overview" | "items" | "receipt"

const LIFECYCLE_STEPS: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
]

const NEXT_ORDER_STATUS_MAP: Partial<
  Record<OrderStatus, { next: OrderStatus; actionKey: string }>
> = {
  pending: { next: "confirmed", actionKey: "ACTION_ACCEPT_ORDER" },
  confirmed: { next: "processing", actionKey: "ACTION_START_PROCESSING" },
  processing: { next: "shipped", actionKey: "ACTION_MARK_SHIPPED" },
  shipped: { next: "delivered", actionKey: "ACTION_MARK_DELIVERED" },
}

export function OrderReviewDialog({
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

  const [activeTab, setActiveTab] = React.useState<ReviewTab>("overview")
  const [status, setStatus] = React.useState<OrderStatus>(
    () => order?.status ?? "pending"
  )
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(
    () => order?.payment_status ?? "pending"
  )
  const [receiptState, setReceiptState] = React.useState<{
    path: string
    url: string | null
  } | null>(null)
  const [paperWidth, setPaperWidth] = React.useState<ThermalPaperWidth>("80mm")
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
    getOrderReceiptSignedUrl(receiptPath).then((res) => {
      if (!active) return
      setReceiptState({
        path: receiptPath,
        url: res.success ? res.data : null,
      })
    })

    return () => {
      active = false
    }
  }, [open, receiptPath])

  if (!order) return null

  const hasReceiptTab = Boolean(
    order.payment_receipt_url || order.payment_reference
  )
  const loadingReceipt =
    Boolean(receiptPath) && receiptState?.path !== receiptPath
  const receiptUrl =
    receiptPath && receiptState?.path === receiptPath ? receiptState.url : null

  const dir = locale === "ar" ? "rtl" : "ltr"
  const NextArrow = dir === "rtl" ? ArrowLeftIcon : ArrowRightIcon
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

  const nextStep = NEXT_ORDER_STATUS_MAP[status]
  const isPaid = paymentStatus === "paid"
  const currentStepIndex = LIFECYCLE_STEPS.indexOf(status)

  const printableOrder: OrderWithItems = {
    ...order,
    status,
    payment_status: paymentStatus,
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
      setPaymentStatus(nextPaymentStatus)
      onOrderUpdated(order.id, nextStatus, nextPaymentStatus)
      toast.success(t("ORDER_UPDATED_SUCCESS"))
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsUpdating(false)
    }
  }

  return (
    <>
      {/* قالب الفاتورة الحرارية المخفي للطباعة */}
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
          className="gap-0 overflow-hidden p-0 text-start sm:max-w-3xl"
        >
          {/* الترويسة + أزرار الطباعة الحرارية */}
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
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${ORDER_STATUS_STYLES[status]}`}
                >
                  {t(`STATUS_${status.toUpperCase()}`)}
                </Badge>
              </div>

              <div className="flex items-center gap-1.5">
                <Select
                  value={paperWidth}
                  onValueChange={(v) => setPaperWidth(v as ThermalPaperWidth)}
                >
                  <SelectTrigger
                    aria-label={t("PAPER_WIDTH_ARIA")}
                    className="h-8 w-20 bg-background text-xs"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="80mm" className="text-xs">
                      80mm
                    </SelectItem>
                    <SelectItem value="58mm" className="text-xs">
                      58mm
                    </SelectItem>
                  </SelectContent>
                </Select>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handlePrintReceipt()}
                  className="h-8 gap-1.5 px-3 text-xs font-medium"
                >
                  <PrinterIcon className="size-3.5 text-primary" />
                  <span>{t("PRINT_THERMAL_RECEIPT_BUTTON")}</span>
                </Button>
              </div>
            </div>
            <DialogDescription className="text-xs">
              {format.dateTime(new Date(order.created_at), {
                dateStyle: "long",
                timeStyle: "short",
              })}
            </DialogDescription>
          </DialogHeader>

          {/* شريط مراحل الطلب + شريط التبويبات (الصفحات) */}
          <div className="space-y-3 border-b border-border/60 bg-muted/25 px-6 pt-3.5 pb-3">
            {/* شريط تقدم مراحل الطلب */}
            {status !== "cancelled" && (
              <div className="flex items-center justify-between gap-1 overflow-x-auto pb-1">
                {LIFECYCLE_STEPS.map((stepKey, idx) => {
                  const isCompleted = currentStepIndex > idx
                  const isCurrent = currentStepIndex === idx
                  return (
                    <React.Fragment key={stepKey}>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={cn(
                            "flex size-5 items-center justify-center rounded-full text-[10px] font-bold transition-colors",
                            isCurrent
                              ? "bg-primary text-primary-foreground"
                              : isCompleted
                                ? "bg-emerald-600 text-white"
                                : "border border-border bg-background text-muted-foreground"
                          )}
                        >
                          {isCompleted ? (
                            <CheckIcon className="size-3" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={cn(
                            "text-[11px] whitespace-nowrap",
                            isCurrent
                              ? "font-semibold text-foreground"
                              : isCompleted
                                ? "font-medium text-emerald-700 dark:text-emerald-400"
                                : "text-muted-foreground"
                          )}
                        >
                          {t(`STATUS_${stepKey.toUpperCase()}`)}
                        </span>
                      </div>
                      {idx < LIFECYCLE_STEPS.length - 1 && (
                        <div
                          className={cn(
                            "h-px min-w-4 flex-1",
                            isCompleted ? "bg-emerald-600/60" : "bg-border"
                          )}
                        />
                      )}
                    </React.Fragment>
                  )
                })}
              </div>
            )}

            {/* أزرار التبويبات (الصفحات) */}
            <div
              role="tablist"
              aria-label={t("REVIEW_TABS_ARIA")}
              className="flex flex-wrap items-center gap-1.5"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "overview"}
                onClick={() => setActiveTab("overview")}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all",
                  activeTab === "overview"
                    ? "bg-background font-semibold text-foreground shadow-2xs ring-1 ring-border/80"
                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                )}
              >
                <ClipboardListIcon className="size-3.5 text-primary" />
                <span>{t("TAB_OVERVIEW")}</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "items"}
                onClick={() => setActiveTab("items")}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all",
                  activeTab === "items"
                    ? "bg-background font-semibold text-foreground shadow-2xs ring-1 ring-border/80"
                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                )}
              >
                <PackageIcon className="size-3.5 text-primary" />
                <span>{t("TAB_ITEMS")}</span>
                <Badge
                  variant="secondary"
                  className="ms-0.5 px-1.5 py-0 text-[10px] tabular-nums"
                >
                  {order.items.length}
                </Badge>
              </button>

              {hasReceiptTab && (
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "receipt"}
                  onClick={() => setActiveTab("receipt")}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-all",
                    activeTab === "receipt"
                      ? "bg-background font-semibold text-foreground shadow-2xs ring-1 ring-border/80"
                      : "text-muted-foreground hover:bg-background/60 hover:text-foreground"
                  )}
                >
                  <ReceiptIcon className="size-3.5 text-primary" />
                  <span>{t("TAB_RECEIPT")}</span>
                  <span
                    className={cn(
                      "size-2 rounded-full",
                      isPaid ? "bg-emerald-500" : "bg-amber-500"
                    )}
                  />
                </button>
              )}
            </div>
          </div>

          {/* محتوى الصفحة النشطة */}
          <ScrollArea
            dir={dir}
            className={`*:data-[slot=scroll-area-viewport]:max-h-[calc(86dvh-13rem)] ${SCROLL_AREA}`}
          >
            <div className="px-6 py-5">
              {/* الصفحة 1: الملخص والتوصيل */}
              {activeTab === "overview" && (
                <div className="space-y-4">
                  {/* شريط الإجراء السريع لحالة الطلب */}
                  {canUpdateOrder && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        {nextStep ? (
                          <Button
                            type="button"
                            size="sm"
                            disabled={isUpdating}
                            onClick={() =>
                              applyStatusUpdate(nextStep.next, paymentStatus)
                            }
                            className="h-8 gap-1.5 px-3.5 text-xs font-semibold"
                          >
                            {isUpdating ? (
                              <Spinner className="size-3.5" />
                            ) : (
                              <CheckCircle2Icon className="size-3.5" />
                            )}
                            <span>{t(nextStep.actionKey)}</span>
                            <NextArrow className="size-3.5 opacity-80" />
                          </Button>
                        ) : (
                          <span className="text-xs font-medium text-muted-foreground">
                            {t("ORDER_LIFECYCLE_FINISHED")}
                          </span>
                        )}
                      </div>

                      <Select
                        value={status}
                        disabled={isUpdating}
                        onValueChange={(v) =>
                          applyStatusUpdate(v as OrderStatus, paymentStatus)
                        }
                      >
                        <SelectTrigger
                          aria-label={t("CHANGE_STATUS_MANUALLY_ARIA")}
                          className="h-8 w-36 bg-background text-xs"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {ORDER_STATUSES.map((s) => (
                            <SelectItem key={s} value={s} className="text-xs">
                              {t(`STATUS_${s.toUpperCase()}`)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {/* شريط حالة الدفع والانتقال السريع لوصل شام كاش */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/2 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-foreground">
                        {t("PAYMENT_STATUS_LABEL")}:
                      </span>
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isPaid
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {t(`PAYMENT_STATUS_${paymentStatus.toUpperCase()}`)}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {hasReceiptTab && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setActiveTab("receipt")}
                          className="h-8 gap-1.5 bg-background px-3 text-xs font-medium shadow-2xs"
                        >
                          <ReceiptIcon className="size-3.5 text-primary" />
                          <span>{t("REVIEW_RECEIPT_TAB_CTA")}</span>
                        </Button>
                      )}

                      {canUpdateOrder && !isPaid && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          disabled={isUpdating}
                          onClick={() => applyStatusUpdate(status, "paid")}
                          className="h-8 gap-1.5 border border-emerald-600/30 bg-emerald-500/10 px-3 text-xs font-semibold text-emerald-700 hover:bg-emerald-500/20 dark:text-emerald-400"
                        >
                          <CheckIcon className="size-3.5" />
                          <span>{t("ACTION_CONFIRM_PAID")}</span>
                        </Button>
                      )}

                      {canUpdateOrder && (
                        <Select
                          value={paymentStatus}
                          disabled={isUpdating}
                          onValueChange={(v) =>
                            applyStatusUpdate(status, v as PaymentStatus)
                          }
                        >
                          <SelectTrigger
                            aria-label={t("PAYMENT_STATUS_LABEL")}
                            className="h-8 w-32 bg-background text-xs"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {PAYMENT_STATUSES.map((ps) => (
                              <SelectItem
                                key={ps}
                                value={ps}
                                className="text-xs"
                              >
                                {t(`PAYMENT_STATUS_${ps.toUpperCase()}`)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </div>
                  </div>

                  {/* بيانات العميل وعنوان التوصيل */}
                  <div className="space-y-2 rounded-xl border border-border/70 bg-card p-4 text-xs">
                    <div className="flex items-center gap-2 font-semibold text-foreground">
                      <MapPinIcon className="size-4 text-primary" />
                      <span>{t("CUSTOMER_AND_ADDRESS_TITLE")}</span>
                    </div>
                    <div className="grid grid-cols-1 gap-1.5 pt-1 text-muted-foreground sm:grid-cols-2">
                      <p className="flex items-center gap-1.5 font-medium text-foreground">
                        <UserIcon className="size-3.5 text-muted-foreground" />
                        <span>{order.customer_name}</span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <PhoneIcon className="size-3.5 text-muted-foreground" />
                        <bdi dir="ltr">
                          {formatPhoneDisplay(order.customer_phone)}
                        </bdi>
                      </p>
                    </div>
                    <p className="leading-relaxed text-muted-foreground">
                      {addressLine}
                    </p>
                    {order.delivery_notes && (
                      <p className="rounded-lg bg-muted/40 px-3 py-2 text-[11px] text-foreground">
                        <span className="font-semibold">
                          {t("DELIVERY_NOTES_LABEL")}:{" "}
                        </span>
                        {order.delivery_notes}
                      </p>
                    )}
                  </div>

                  {/* ملخص الفاتورة */}
                  <div className="space-y-1.5 rounded-xl border border-border/70 bg-muted/30 p-4 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("SUBTOTAL_LABEL")}</span>
                      <bdi className="tabular-nums">
                        {formatOrderAmount(
                          order.subtotal_amount,
                          order.currency_code,
                          locale
                        )}
                      </bdi>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>{t("DELIVERY_FEE_LABEL")}</span>
                      <bdi className="tabular-nums">
                        {order.delivery_fee > 0
                          ? formatOrderAmount(
                              order.delivery_fee,
                              order.currency_code,
                              locale
                            )
                          : t("FREE_DELIVERY")}
                      </bdi>
                    </div>
                    <div className="flex justify-between border-t border-border/60 pt-2 text-sm font-bold text-foreground">
                      <span>{t("TOTAL_LABEL")}</span>
                      <bdi className="tabular-nums">
                        {formatOrderAmount(
                          order.total_amount,
                          order.currency_code,
                          locale
                        )}
                      </bdi>
                    </div>
                  </div>
                </div>
              )}

              {/* الصفحة 2: المنتجات المطلوبة */}
              {activeTab === "items" && (
                <div className="space-y-3">
                  <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
                    {order.items.map((item) => (
                      <li
                        key={item.id}
                        className="flex items-center justify-between gap-3 p-3.5 text-xs"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/30">
                            {item.image_url ? (
                              <Image
                                src={item.image_url}
                                alt={item.product_name}
                                width={44}
                                height={44}
                                unoptimized
                                className="size-full object-cover"
                              />
                            ) : (
                              <ShoppingBagIcon className="size-4 text-muted-foreground/60" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="truncate font-medium text-foreground">
                              {item.product_name}
                            </p>
                            <p className="text-[11px] text-muted-foreground tabular-nums">
                              {item.variant_name
                                ? `${item.variant_name} • `
                                : ""}
                              <bdi>
                                {formatOrderAmount(
                                  item.unit_price,
                                  order.currency_code,
                                  locale
                                )}
                              </bdi>{" "}
                              × {item.quantity}
                            </p>
                          </div>
                        </div>

                        <bdi className="shrink-0 font-semibold text-foreground tabular-nums">
                          {formatOrderAmount(
                            item.line_total,
                            order.currency_code,
                            locale
                          )}
                        </bdi>
                      </li>
                    ))}
                  </ul>

                  <div className="flex items-center justify-between rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-sm font-bold text-foreground">
                    <span>{t("TOTAL_LABEL")}</span>
                    <bdi className="tabular-nums">
                      {formatOrderAmount(
                        order.total_amount,
                        order.currency_code,
                        locale
                      )}
                    </bdi>
                  </div>
                </div>
              )}

              {/* الصفحة 3: وصل التحويل (شام كاش) */}
              {activeTab === "receipt" && hasReceiptTab && (
                <div className="space-y-4">
                  {/* شريط حالة الدفع + زر التأكيد المباشر */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/30 p-3.5">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-muted-foreground">
                        {t("PAYMENT_STATUS_LABEL")}:
                      </span>
                      <Badge
                        variant="outline"
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          isPaid
                            ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                            : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                        }`}
                      >
                        {t(`PAYMENT_STATUS_${paymentStatus.toUpperCase()}`)}
                      </Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {receiptUrl && (
                        <Button
                          asChild
                          variant="outline"
                          size="sm"
                          className="h-8 gap-1.5 bg-background px-3 text-xs"
                        >
                          <a
                            href={receiptUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <ExternalLinkIcon className="size-3.5" />
                            <span>{t("OPEN_FULL_RECEIPT")}</span>
                          </a>
                        </Button>
                      )}

                      {canUpdateOrder && !isPaid && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={isUpdating}
                          onClick={() => applyStatusUpdate(status, "paid")}
                          className="h-8 gap-1.5 bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          {isUpdating ? (
                            <Spinner className="size-3.5" />
                          ) : (
                            <CheckIcon className="size-3.5" />
                          )}
                          <span>{t("ACTION_CONFIRM_PAID")}</span>
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* رقم العملية */}
                  {order.payment_reference && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/60 bg-card px-4 py-2.5 text-xs">
                      <span className="text-muted-foreground">
                        {t("TRANSACTION_REF_LABEL")}:
                      </span>
                      <div className="flex items-center gap-2">
                        <code dir="ltr" className="font-mono font-semibold">
                          {order.payment_reference}
                        </code>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => {
                            navigator.clipboard.writeText(
                              order.payment_reference ?? ""
                            )
                            setCopiedRef(true)
                            setTimeout(() => setCopiedRef(false), 1800)
                          }}
                          className="size-6"
                        >
                          {copiedRef ? (
                            <CheckIcon className="size-3 text-emerald-600" />
                          ) : (
                            <CopyIcon className="size-3" />
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* صورة وصل التحويل */}
                  {order.payment_receipt_url && (
                    <>
                      {loadingReceipt ? (
                        <div className="flex h-56 items-center justify-center rounded-xl border border-border/60 bg-muted/30">
                          <Spinner className="size-5" />
                        </div>
                      ) : receiptUrl ? (
                        <div className="flex justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/20 p-3">
                          <Image
                            src={receiptUrl}
                            alt="Sham Cash Receipt"
                            width={640}
                            height={800}
                            unoptimized
                            className="max-h-[46dvh] w-auto rounded-lg object-contain shadow-xs"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                          <FileImageIcon className="size-4" />
                          <span>{t("RECEIPT_UNAVAILABLE")}</span>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
            <ScrollBar orientation="vertical" className="my-3 w-1.5 p-0" />
          </ScrollArea>

          <DialogFooter className="border-t border-border/60 bg-muted/20 px-6 py-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="h-9 px-5 text-xs font-medium"
            >
              {t("CLOSE_BUTTON")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}