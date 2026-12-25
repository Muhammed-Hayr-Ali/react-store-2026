"use client"

/**
 * @file components/store/account/orders/order-details-dialog.tsx
 * @role Responsive order details modal that sizes to content and scrolls up to the current max height.
 * @inputs order: OrderWithItems | null, open: boolean, onOpenChange: (open: boolean) => void, onCancelled?: (orderId: string) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import {
  CheckCircle2Icon,
  CreditCardIcon,
  MapPinIcon,
  PhoneIcon,
  ShoppingBagIcon,
  UserIcon,
  XCircleIcon,
} from "lucide-react"

import type { OrderStatus, OrderWithItems } from "@/lib/actions/orders"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ORDER_STATUS_STYLES } from "./order-card"
import { StorageImage } from "@/components/shared/storage-image"

interface OrderDetailsDialogProps {
  order: OrderWithItems | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled?: (orderId: string) => void
}

const PROGRESS_STEPS: Exclude<OrderStatus, "cancelled">[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
]

function isValidAmount(value: number | string | null | undefined): boolean {
  return value != null && Number.isFinite(Number(value))
}

export function OrderDetailsDialog({
  order,
  open,
  onOpenChange,
}: OrderDetailsDialogProps) {
  const t = useTranslations("Orders")
  const locale = useLocale()
  const format = useFormatter()

  if (!order) return null

  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const dir = isRtl ? "rtl" : "ltr"
  const separator = isRtl ? "، " : ", "
  const isCancelled = order.status === "cancelled"
  const currentStepIndex =
    order.status === "cancelled" ? -1 : PROGRESS_STEPS.indexOf(order.status)

  const addressLine = [
    order.country,
    order.city,
    order.area,
    order.street_address,
    order.building_details,
  ]
    .filter(Boolean)
    .join(separator)

  const hasValidSubtotal = isValidAmount(order.subtotal_amount)
  const hasValidDeliveryFee = isValidAmount(order.delivery_fee)
  const hasDeliveryFee = hasValidDeliveryFee && Number(order.delivery_fee) > 0
  const hasDiscount =
    isValidAmount(order.discount_amount) && Number(order.discount_amount) > 0
  const hasValidTotal = isValidAmount(order.total_amount)

  const title = `${t("ORDER_DETAILS_TITLE")} #${order.order_number}`
  const subtitle = format.dateTime(new Date(order.created_at), {
    dateStyle: "long",
    timeStyle: "short",
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 text-start sm:max-h-[88dvh] sm:w-full sm:max-w-2xl"
      >
        <DialogHeader className="shrink-0 border-b border-border/60 px-4 py-3.5 pe-12 text-start sm:px-6 sm:py-4">
          <DialogTitle className="text-base font-medium">{title}</DialogTitle>
          <DialogDescription className="text-xs">{subtitle}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          <div className="space-y-6">
            {/* شارة الحالة ومسار التتبع */}
            <div className="rounded-xl border border-border/70 bg-muted/20 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-muted-foreground">
                  {t("ORDER_STATUS_LABEL")}
                </span>
                <Badge
                  variant="outline"
                  className={cn(
                    "h-7 rounded-full px-3 text-[11px] font-medium",
                    ORDER_STATUS_STYLES[order.status]
                  )}
                >
                  {t(`STATUS_${order.status.toUpperCase()}`)}
                </Badge>
              </div>

              {isCancelled ? (
                <div className="mt-3 flex items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  <XCircleIcon className="size-4 shrink-0" />
                  <span>{t("ORDER_CANCELLED_NOTICE")}</span>
                </div>
              ) : (
                <ol className="mt-4 grid grid-cols-5 gap-1.5">
                  {PROGRESS_STEPS.map((step, index) => {
                    const isCompleted = index <= currentStepIndex
                    return (
                      <li
                        key={step}
                        className="flex flex-col items-center gap-1.5"
                      >
                        <div
                          className={cn(
                            "h-1.5 w-full rounded-full transition-colors",
                            isCompleted ? "bg-primary" : "bg-muted"
                          )}
                        />
                        <span
                          className={cn(
                            "line-clamp-1 text-center text-[10px]",
                            isCompleted
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {t(`STATUS_${step.toUpperCase()}`)}
                        </span>
                      </li>
                    )
                  })}
                </ol>
              )}
            </div>

            {/* قائمة المنتجات */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-foreground">
                {t("ORDER_ITEMS_SECTION_TITLE")} ({order.items.length})
              </h3>

              <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
                {order.items.map((item) => {
                  const hasValidUnitPrice = isValidAmount(item.unit_price)
                  const hasValidLineTotal = isValidAmount(item.line_total)

                  return (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 p-3"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-border/60 bg-muted/30">
                          {item.image_url ? (
                            <StorageImage
                              src={item.image_url}
                              bucket="public"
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
                        <div className="min-w-0 space-y-0.5">
                          <p className="truncate text-xs font-medium text-foreground">
                            {item.product_name}
                          </p>
                          {item.variant_name && (
                            <p className="truncate text-[11px] text-muted-foreground">
                              {item.variant_name}
                            </p>
                          )}
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            <bdi>
                              {hasValidUnitPrice
                                ? `${item.unit_price} ${currencySymbol}`
                                : "—"}
                            </bdi>{" "}
                            × {item.quantity}
                          </p>
                        </div>
                      </div>

                      <p className="inline-flex shrink-0 items-baseline gap-1 text-xs font-semibold text-foreground tabular-nums">
                        <bdi>{hasValidLineTotal ? item.line_total : "—"}</bdi>
                        {hasValidLineTotal && (
                          <span className="text-[10px] font-medium text-muted-foreground">
                            {currencySymbol}
                          </span>
                        )}
                      </p>
                    </li>
                  )
                })}
              </ul>
            </div>

            {/* عنوان التوصيل ومعلومات الدفع */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-2 rounded-xl border border-border/70 bg-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <MapPinIcon className="size-4 text-primary" />
                  <span>{t("DELIVERY_ADDRESS_TITLE")}</span>
                </div>

                <div className="space-y-1 text-xs text-muted-foreground">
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
                  <p className="pt-0.5 leading-relaxed">{addressLine}</p>
                  {order.delivery_notes && (
                    <p className="pt-1 text-[11px] italic">
                      {t("DELIVERY_NOTES_PREFIX")}: {order.delivery_notes}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-border/70 bg-card p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                  <CreditCardIcon className="size-4 text-primary" />
                  <span>{t("PAYMENT_INFO_TITLE")}</span>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {t("PAYMENT_METHOD_LABEL")}
                    </span>
                    <span className="font-medium text-foreground">
                      {t(`PAYMENT_${order.payment_method.toUpperCase()}`)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-muted-foreground">
                      {t("PAYMENT_STATUS_LABEL")}
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <CheckCircle2Icon className="size-3.5 text-primary" />
                      <span>
                        {t(
                          `PAYMENT_STATUS_${order.payment_status.toUpperCase()}`
                        )}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ملخص الفاتورة */}
            <div className="space-y-2 rounded-xl border border-border/70 bg-muted/30 p-4 text-xs">
              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("SUBTOTAL_LABEL")}</span>
                <span className="inline-flex items-baseline gap-1 tabular-nums">
                  <bdi>{hasValidSubtotal ? order.subtotal_amount : "—"}</bdi>
                  {hasValidSubtotal && <span>{currencySymbol}</span>}
                </span>
              </div>

              <div className="flex items-center justify-between text-muted-foreground">
                <span>{t("DELIVERY_FEE_LABEL")}</span>
                <span className="inline-flex items-baseline gap-1 tabular-nums">
                  {hasDeliveryFee ? (
                    <>
                      <bdi>{order.delivery_fee}</bdi>
                      <span>{currencySymbol}</span>
                    </>
                  ) : (
                    <span>{t("FREE_DELIVERY")}</span>
                  )}
                </span>
              </div>

              {hasDiscount && (
                <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400">
                  <span>{t("DISCOUNT_LABEL")}</span>
                  <span className="inline-flex items-baseline gap-1 tabular-nums">
                    <bdi dir="ltr">-{order.discount_amount}</bdi>
                    <span>{currencySymbol}</span>
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-border/60 pt-2.5 text-sm font-bold text-foreground">
                <span>{t("TOTAL_LABEL")}</span>
                <span className="inline-flex items-baseline gap-1 tabular-nums">
                  <bdi>{hasValidTotal ? order.total_amount : "—"}</bdi>
                  {hasValidTotal && (
                    <span className="text-xs font-medium text-muted-foreground">
                      {currencySymbol}
                    </span>
                  )}
                </span>
              </div>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
