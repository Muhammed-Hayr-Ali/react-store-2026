"use client"

/**
 * @file components/dashboard/orders/order-review-dialog.tsx
 * @role Step-by-step admin order review: verify payment, confirm address, pack items, print and hand off to delivery.
 *
 * Related files: order-review-steps.tsx (the four step views), order-review-parts.tsx (small shared pieces).
 */

import * as React from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { useReactToPrint } from "react-to-print"
import {
  AlertCircleIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  CheckCircle2Icon,
  CheckIcon,
  MapPinIcon,
  PackageCheckIcon,
  ReceiptIcon,
  TruckIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react"

import {
  updateAdminOrderStatus,
  type OrderStatus,
  type OrderWithItems,
  type PaymentStatus,
} from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { useUser } from "@/lib/context/user-context"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { SCROLL_AREA } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Spinner } from "@/components/ui/spinner"
import {
  Dialog,
  DialogClose,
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
import {
  AddressStep,
  DispatchStep,
  ItemsStep,
  PaymentStep,
} from "./order-review-steps"
import { useReceiptUrl } from "./order-review-parts"

/* -------------------------------------------------------------------------- */
/*  Config                                                                    */
/* -------------------------------------------------------------------------- */

type StepId = "payment" | "address" | "items" | "dispatch"

const STEPS: Array<{
  id: StepId
  titleKey: string
  icon: React.ComponentType<{ className?: string }>
}> = [
  { id: "payment", titleKey: "STEP_PAYMENT_TITLE", icon: ReceiptIcon },
  { id: "address", titleKey: "STEP_ADDRESS_TITLE", icon: MapPinIcon },
  { id: "items", titleKey: "STEP_ITEMS_TITLE", icon: PackageCheckIcon },
  { id: "dispatch", titleKey: "STEP_DISPATCH_TITLE", icon: TruckIcon },
]

const PAYMENT_STATUS_STYLES: Record<PaymentStatus, string> = {
  paid: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  failed: "border-destructive/30 bg-destructive/10 text-destructive",
  pending:
    "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  refunded: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
}

const PILL =
  "h-9 w-full gap-1.5 rounded-full px-3.5 text-xs sm:h-8 sm:w-auto"

function getInitialStep(order: OrderWithItems): StepId {
  if (order.status === "shipped" || order.status === "delivered") {
    return "dispatch"
  }
  if (order.status === "processing" || order.status === "confirmed") {
    return "items"
  }
  if (
    order.payment_status === "paid" ||
    order.payment_method === "cash_on_delivery"
  ) {
    return "address"
  }
  return "payment"
}

/* -------------------------------------------------------------------------- */
/*  Public component                                                          */
/* -------------------------------------------------------------------------- */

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

export function OrderReviewDialog({ order, ...props }: OrderReviewDialogProps) {
  if (!order) return null

  return <OrderReviewBody key={order.id} order={order} {...props} />
}

/* -------------------------------------------------------------------------- */
/*  Body: state + frame                                                       */
/* -------------------------------------------------------------------------- */

type BodyProps = Omit<OrderReviewDialogProps, "order"> & {
  order: OrderWithItems
}

function OrderReviewBody({
  order,
  open,
  onOpenChange,
  onOrderUpdated,
}: BodyProps) {
  const t = useTranslations("OrdersManagement")
  const tErrors = useTranslations("ActionErrors")
  const locale = useLocale()
  const format = useFormatter()
  const { hasPermission } = useUser()

  const canUpdate =
    hasPermission(PERMISSIONS.UPDATE_ORDER) ||
    hasPermission(PERMISSIONS.MANAGE_ORDERS)

  const [step, setStep] = React.useState<StepId>(() => getInitialStep(order))
  const [status, setStatus] = React.useState<OrderStatus>(order.status)
  const [paymentStatus, setPaymentStatus] = React.useState<PaymentStatus>(
    order.payment_status
  )
  const [checked, setChecked] = React.useState<Record<string, boolean>>({})
  const [paperWidth, setPaperWidth] = React.useState<ThermalPaperWidth>("80mm")
  const [isUpdating, setIsUpdating] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const receipt = useReceiptUrl(order.payment_receipt_url ?? null, open)

  const printRef = React.useRef<HTMLDivElement>(null)
  const print = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Receipt-${order.order_number}`,
  })

  const dir = locale === "ar" ? "rtl" : "ltr"
  const NextArrow = dir === "rtl" ? ArrowLeftIcon : ArrowRightIcon

  const money = (amount: number) => formatOrderAmount(amount, "SYP", locale)

  const addressLine = [
    order.country,
    order.city,
    order.area,
    order.street_address,
    order.building_details,
  ]
    .filter(Boolean)
    .join(locale === "ar" ? "، " : ", ")

  const stepIndex = STEPS.findIndex((s) => s.id === step)

  const allPacked =
    order.items.length > 0 && order.items.every((item) => checked[item.id])
  const canOpenDispatch =
    allPacked || status === "shipped" || status === "delivered"

  function handleOpenChange(nextOpen: boolean) {
    if (isUpdating) return
    onOpenChange(nextOpen)
  }

  function handleSelectStep(nextStep: StepId) {
    setErrorMessage(null)
    setStep(nextStep)
  }

  async function update(
    nextStatus: OrderStatus,
    nextPayment: PaymentStatus,
    options?: {
      nextStep?: StepId
      closeOnSuccess?: boolean
    }
  ) {
    if (!canUpdate || isUpdating) return

    setErrorMessage(null)
    setIsUpdating(true)
    try {
      const result = await updateAdminOrderStatus({
        order_id: order.id,
        status: nextStatus,
        payment_status: nextPayment,
      })

      if (!result.success) {
        setErrorMessage(tErrors(getActionErrorKey(result.error)))
        return
      }

      setStatus(nextStatus)
      setPaymentStatus(nextPayment)
      onOrderUpdated(order.id, nextStatus, nextPayment)

      if (options?.closeOnSuccess) {
        onOpenChange(false)
        return
      }

      if (options?.nextStep) setStep(options.nextStep)
    } catch {
      setErrorMessage(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsUpdating(false)
    }
  }

  const spinnerOr = (icon: React.ReactNode) =>
    isUpdating ? <Spinner className="size-3.5" /> : icon

  function renderStepActions() {
    if (!canUpdate) return null

    switch (step) {
      case "payment":
        return (
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUpdating}
              onClick={() => update(status, "failed")}
              className={cn(
                PILL,
                "border-destructive/40 text-destructive hover:bg-destructive/10"
              )}
            >
              <XCircleIcon className="size-3.5" />
              {t("ACTION_MARK_PAYMENT_FAILED")}
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={isUpdating}
              onClick={() => update(status, "paid", { nextStep: "address" })}
              className={cn(
                PILL,
                "bg-emerald-600 font-semibold text-white hover:bg-emerald-700"
              )}
            >
              {spinnerOr(<CheckIcon className="size-3.5" />)}
              {t("ACTION_MARK_PAYMENT_PAID")}
            </Button>
          </>
        )

      case "address":
        return (
          <>
            {status !== "cancelled" && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUpdating}
                onClick={() => update("cancelled", paymentStatus)}
                className={cn(
                  PILL,
                  "border-destructive/40 text-destructive hover:bg-destructive/10"
                )}
              >
                <XCircleIcon className="size-3.5" />
                {t("ACTION_CANCEL_OUT_OF_RANGE")}
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              disabled={isUpdating}
              onClick={() =>
                update("confirmed", paymentStatus, { nextStep: "items" })
              }
              className={cn(PILL, "font-semibold")}
            >
              {spinnerOr(<CheckCircle2Icon className="size-3.5" />)}
              {t("ACTION_CONFIRM_ADDRESS_AND_ORDER")}
            </Button>
          </>
        )

      case "items":
        return (
          <Button
            type="button"
            size="sm"
            disabled={isUpdating || !canOpenDispatch}
            onClick={() =>
              status === "pending" || status === "confirmed"
                ? update("processing", paymentStatus, { nextStep: "dispatch" })
                : handleSelectStep("dispatch")
            }
            className={cn(PILL, "font-semibold")}
          >
            {t("ACTION_PROCEED_TO_PRINT_DISPATCH")}
            <NextArrow className="size-3.5" />
          </Button>
        )

      case "dispatch":
        if (status === "delivered") {
          return (
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <span className="text-center text-xs font-medium text-emerald-700 sm:text-start dark:text-emerald-400">
                {t("ORDER_LIFECYCLE_FINISHED")}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUpdating}
                onClick={() => handleOpenChange(false)}
                className={PILL}
              >
                {t("CLOSE_BUTTON")}
              </Button>
            </div>
          )
        }

        if (status === "shipped") {
          return (
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUpdating}
                onClick={() =>
                  update("delivered", "paid", { closeOnSuccess: true })
                }
                className={cn(
                  PILL,
                  "border-emerald-500/40 text-emerald-700 hover:bg-emerald-500/10 dark:text-emerald-400"
                )}
              >
                {spinnerOr(<CheckCircle2Icon className="size-3.5" />)}
                {t("ACTION_MARK_DELIVERED")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isUpdating}
                onClick={() => handleOpenChange(false)}
                className={cn(PILL, "font-semibold")}
              >
                {t("CLOSE_BUTTON")}
              </Button>
            </div>
          )
        }

        return (
          <Button
            type="button"
            size="sm"
            disabled={isUpdating}
            onClick={() =>
              update("shipped", paymentStatus, { closeOnSuccess: true })
            }
            className={cn(PILL, "font-semibold")}
          >
            {spinnerOr(<TruckIcon className="size-3.5" />)}
            {t("ACTION_HANDOFF_TO_DELIVERY")}
          </Button>
        )
    }
  }

  return (
    <>
      <div className="hidden">
        <OrderThermalReceipt
          ref={printRef}
          order={{ ...order, status, payment_status: paymentStatus }}
          paperWidth={paperWidth}
        />
      </div>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          dir={dir}
          showCloseButton={false}
          onOpenAutoFocus={(event) => event.preventDefault()}
          onInteractOutside={(event) => {
            if (isUpdating) event.preventDefault()
          }}
          onEscapeKeyDown={(event) => {
            if (isUpdating) event.preventDefault()
          }}
          className="flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 text-start sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-3xl"
        >
          <DialogHeader className="shrink-0 border-b bg-card/60 px-4 py-3 text-start sm:px-6">
            <div className="flex items-center justify-between gap-x-3 gap-y-1.5">
              <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <DialogTitle className="font-mono text-base font-bold">
                  <bdi dir="ltr">#{order.order_number}</bdi>
                </DialogTitle>
                <DialogDescription className="text-xs">
                  {format.dateTime(new Date(order.created_at), {
                    dateStyle: "long",
                    timeStyle: "short",
                  })}
                </DialogDescription>
                <Badge variant="outline" className="rounded-full text-[11px]">
                  {t(`PAYMENT_${order.payment_method.toUpperCase()}`)}
                </Badge>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <Badge
                  variant="outline"
                  className={cn(
                    "hidden rounded-full text-[11px] sm:inline-flex",
                    ORDER_STATUS_STYLES[status]
                  )}
                >
                  {t(`STATUS_${status.toUpperCase()}`)}
                </Badge>
                <Badge
                  variant="outline"
                  className={cn(
                    "hidden rounded-full text-[11px] sm:inline-flex",
                    PAYMENT_STATUS_STYLES[paymentStatus]
                  )}
                >
                  {t(`PAYMENT_STATUS_${paymentStatus.toUpperCase()}`)}
                </Badge>
                <DialogClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    disabled={isUpdating}
                    aria-label={t("CLOSE_BUTTON")}
                    className="ms-1 size-8 rounded-full bg-muted hover:bg-muted/70"
                  >
                    <XIcon className="size-4" />
                  </Button>
                </DialogClose>
              </div>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5 sm:hidden">
              <Badge
                variant="outline"
                className={cn(
                  "rounded-full text-[11px]",
                  ORDER_STATUS_STYLES[status]
                )}
              >
                {t(`STATUS_${status.toUpperCase()}`)}
              </Badge>
              <Badge
                variant="outline"
                className={cn(
                  "rounded-full text-[11px]",
                  PAYMENT_STATUS_STYLES[paymentStatus]
                )}
              >
                {t(`PAYMENT_STATUS_${paymentStatus.toUpperCase()}`)}
              </Badge>
            </div>
          </DialogHeader>

          <div
            role="tablist"
            aria-label={t("WORKFLOW_STEPS_ARIA")}
            className="flex shrink-0 gap-1 overflow-x-auto border-b bg-muted/25 px-4 py-2.5 sm:px-6"
          >
            {STEPS.map((s, index) => {
              const Icon = s.icon
              const selected = step === s.id
              const done = index < stepIndex

              return (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  disabled={
                    isUpdating || (s.id === "dispatch" && !canOpenDispatch)
                  }
                  onClick={() => handleSelectStep(s.id)}
                  className={cn(
                    "flex shrink-0 items-center gap-2 rounded-full px-3 py-1.5 text-xs transition-colors disabled:pointer-events-none disabled:opacity-50",
                    selected
                      ? "bg-background font-semibold shadow-xs ring-1 ring-border"
                      : done
                        ? "text-emerald-700 hover:bg-background/70 dark:text-emerald-400"
                        : "text-muted-foreground hover:bg-background/70"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-5 items-center justify-center rounded-full text-[10px] font-bold",
                      selected
                        ? "bg-foreground text-background"
                        : done
                          ? "bg-emerald-600 text-white"
                          : "border bg-background"
                    )}
                  >
                    {done ? <CheckIcon className="size-3" /> : index + 1}
                  </span>
                  <Icon className="size-3.5 shrink-0" />
                  <span className="whitespace-nowrap">{t(s.titleKey)}</span>
                </button>
              )
            })}
          </div>

          <ScrollArea
            dir={dir}
            className={cn(
              "min-h-0 flex-1 *:data-[slot=scroll-area-viewport]:h-full",
              SCROLL_AREA
            )}
          >
            <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-5">
              {errorMessage && (
                <div
                  role="alert"
                  className="flex items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircleIcon className="size-4 shrink-0" />
                    <span>{errorMessage}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={t("CLOSE_BUTTON")}
                    onClick={() => setErrorMessage(null)}
                    className="rounded-md p-0.5 text-destructive/80 hover:bg-destructive/15 hover:text-destructive"
                  >
                    <XIcon className="size-3.5" />
                  </button>
                </div>
              )}

              {step === "payment" && (
                <PaymentStep order={order} receipt={receipt} money={money} />
              )}
              {step === "address" && (
                <AddressStep order={order} addressLine={addressLine} />
              )}
              {step === "items" && (
                <ItemsStep
                  order={order}
                  checked={checked}
                  onChange={setChecked}
                  money={money}
                />
              )}
              {step === "dispatch" && (
                <DispatchStep
                  order={order}
                  addressLine={addressLine}
                  paperWidth={paperWidth}
                  onPaperWidthChange={setPaperWidth}
                  onPrint={() => print()}
                  money={money}
                />
              )}
            </div>
            <ScrollBar orientation="vertical" className="my-3 w-1.5 p-0" />
          </ScrollArea>

          <DialogFooter className="shrink-0 flex-col-reverse gap-2 border-t bg-card/60 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:px-6">
            <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center sm:justify-end">
              {renderStepActions()}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}