"use client"

/**
 * @file components/store/account/orders/order-card.tsx
 * @role Client card displaying an order summary, status badge, item thumbnails, QR receipt confirmation, reorder, and cancel actions.
 * @inputs order: OrderWithItems, onViewDetails: () => void, onCancelled: (orderId: string) => void, onStatusChanged?: (orderId: string, status: OrderStatus) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import Image from "next/image"
import { useRouter } from "next/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CalendarIcon,
  EyeIcon,
  MapPinIcon,
  PackageIcon,
  QrCodeIcon,
  ShoppingBagIcon,
  XCircleIcon,
} from "lucide-react"

import {
  cancelOrder,
  type OrderStatus,
  type OrderWithItems,
} from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { useCart } from "@/lib/context/cart-context"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { DeliveryQrDialog } from "./delivery-qr-dialog"
import { StorageImage } from "@/components/shared/storage-image"

interface OrderCardProps {
  order: OrderWithItems
  onViewDetails: () => void
  onCancelled: (orderId: string) => void
  onStatusChanged?: (orderId: string, status: OrderStatus) => void
}

export const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  pending:
    "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  confirmed: "border-sky-600/30 bg-sky-500/10 text-sky-700 dark:text-sky-400",
  processing:
    "border-indigo-600/30 bg-indigo-500/10 text-indigo-700 dark:text-indigo-400",
  shipped: "border-blue-600/30 bg-blue-500/10 text-blue-700 dark:text-blue-400",
  delivered:
    "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  cancelled: "border-destructive/30 bg-destructive/10 text-destructive",
}

export function OrderCard({
  order,
  onViewDetails,
  onCancelled,
  onStatusChanged,
}: OrderCardProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Orders")
  const format = useFormatter()
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const router = useRouter()
  const { addItem } = useCart()

  const [statusOverride, setStatusOverride] = React.useState<{
    orderId: string
    sourceStatus: OrderStatus
    nextStatus: OrderStatus
  } | null>(null)
  const [isCancelling, setIsCancelling] = React.useState(false)
  const [isReordering, setIsReordering] = React.useState(false)
  const [cancelDialogOpen, setCancelDialogOpen] = React.useState(false)
  const [qrDialogOpen, setQrDialogOpen] = React.useState(false)

  const currentStatus: OrderStatus =
    statusOverride?.orderId === order.id &&
    statusOverride.sourceStatus === order.status
      ? statusOverride.nextStatus
      : order.status

  const hasValidTotal =
    order.total_amount != null && Number.isFinite(Number(order.total_amount))

  const canCancel = currentStatus === "pending"
  const canConfirmReceipt = currentStatus === "shipped"
  const canReorder = order.items.some((item) => Boolean(item.product_id))
  const totalItemsCount = order.items.reduce(
    (sum, item) => sum + item.quantity,
    0
  )
  const visibleItems = order.items.slice(0, 3)
  const extraItemsCount = Math.max(0, order.items.length - visibleItems.length)

  const separator = isRtl ? "، " : ", "
  const locationLine = [order.city, order.area].filter(Boolean).join(separator)

  async function handleCancel(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    if (!canCancel || isCancelling) return

    setIsCancelling(true)
    try {
      const result = await cancelOrder({ order_id: order.id })
      if (!result.success) {
        setCancelDialogOpen(false)
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setCancelDialogOpen(false)
      setStatusOverride({
        orderId: order.id,
        sourceStatus: order.status,
        nextStatus: "cancelled",
      })
      onCancelled(order.id)
      onStatusChanged?.(order.id, "cancelled")
      toast.success(t("CANCEL_SUCCESS"))
      router.refresh()
    } catch {
      setCancelDialogOpen(false)
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsCancelling(false)
    }
  }

  async function handleReorder() {
    if (!canReorder || isReordering) return

    setIsReordering(true)
    try {
      const validItems = order.items.filter((item) => Boolean(item.product_id))
      for (const item of validItems) {
        if (!item.product_id) continue
        await addItem({
          product_id: item.product_id,
          variant_id: item.variant_id ?? null,
          quantity: item.quantity,
        })
      }
      toast.success(t("REORDER_SUCCESS"))
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsReordering(false)
    }
  }

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-sm",
        currentStatus === "delivered"
          ? "border-border/70"
          : currentStatus === "cancelled"
            ? "border-border/60 opacity-90"
            : "border-primary/30"
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        {/* رأس البطاقة: رقم الطلب + التاريخ + شارة الحالة */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <PackageIcon className="size-5" />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  dir="ltr"
                  className="font-mono text-sm font-semibold text-foreground"
                >
                  #{order.order_number}
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="size-3.5" />
                  <span>
                    {format.dateTime(new Date(order.created_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </span>

                {locationLine && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPinIcon className="size-3.5" />
                    <span className="truncate">{locationLine}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          <Badge
            variant="outline"
            className={cn(
              "h-7 shrink-0 rounded-full px-3 text-[11px] font-medium",
              ORDER_STATUS_STYLES[currentStatus]
            )}
          >
            {t(`STATUS_${currentStatus.toUpperCase()}`)}
          </Badge>
        </div>

        {/* مصغرات المنتجات + الإجمالي */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-border/50 pt-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center -space-x-2 rtl:space-x-reverse">
              {visibleItems.map((item) => (
                <div
                  key={item.id}
                  title={item.product_name}
                  className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border-2 border-card bg-muted/40"
                >
                  {item.image_url ? (
                    <StorageImage
                      src={item.image_url}
                      bucket="public"
                      alt={item.product_name}
                      width={44}
                      height={44}
                      unoptimized
                      className="size-full object-cover"
                    />
                  ) : (
                    <ShoppingBagIcon className="size-4 text-muted-foreground/60" />
                  )}{" "}
                </div>
              ))}

              {extraItemsCount > 0 && (
                <div className="relative flex size-11 shrink-0 items-center justify-center rounded-xl border-2 border-card bg-muted text-xs font-semibold text-foreground tabular-nums">
                  +{extraItemsCount}
                </div>
              )}
            </div>

            <div className="min-w-0 space-y-0.5 text-xs">
              <p className="line-clamp-1 font-medium text-foreground">
                {order.items[0]?.product_name}
                {order.items.length > 1 &&
                  ` ${t("MORE_ITEMS_SUFFIX", { count: order.items.length - 1 })}`}
              </p>
              <p className="text-muted-foreground">
                {t("ITEMS_COUNT", { count: totalItemsCount })} •{" "}
                {t(`PAYMENT_${order.payment_method.toUpperCase()}`)}
              </p>
            </div>
          </div>

          <div className="ms-auto text-end">
            <p className="text-[11px] text-muted-foreground">
              {t("TOTAL_LABEL")}
            </p>
            <p className="inline-flex items-baseline gap-1 text-sm font-bold text-foreground tabular-nums">
              <bdi>{hasValidTotal ? order.total_amount : "—"}</bdi>
              {hasValidTotal && (
                <span className="text-[11px] font-medium text-muted-foreground">
                  {currencySymbol}
                </span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* شريط الإجراءات السفلي */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onViewDetails}
            className="h-8 w-fit px-3 text-xs font-medium"
          >
            <EyeIcon className="size-3.5" />
            <span>{t("VIEW_DETAILS_BUTTON")}</span>
          </Button>

          {canConfirmReceipt && (
            <>
              <Button
                type="button"
                size="sm"
                onClick={() => setQrDialogOpen(true)}
                className="h-8 w-fit gap-1.5 px-3 text-xs font-semibold shadow-xs"
              >
                <QrCodeIcon className="size-3.5" />
                <span>{t("CONFIRM_RECEIPT_BUTTON")}</span>
              </Button>

              <DeliveryQrDialog
                orderId={order.id}
                orderNumber={order.order_number}
                open={qrDialogOpen}
                onOpenChange={setQrDialogOpen}
                onDelivered={(deliveredOrderId) => {
                  setStatusOverride({
                    orderId: order.id,
                    sourceStatus: order.status,
                    nextStatus: "delivered",
                  })
                  onStatusChanged?.(deliveredOrderId, "delivered")
                }}
              />
            </>
          )}

          {canCancel && (
            <AlertDialog
              open={cancelDialogOpen}
              onOpenChange={(nextOpen) => {
                if (!isCancelling) setCancelDialogOpen(nextOpen)
              }}
            >
              <AlertDialogTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isCancelling}
                  className="h-8 w-fit px-3 text-xs font-medium text-destructive hover:bg-destructive/5 hover:text-destructive"
                >
                  {isCancelling ? (
                    <Spinner className="size-3.5" />
                  ) : (
                    <XCircleIcon className="size-3.5" />
                  )}
                  <span>{t("CANCEL_ORDER_BUTTON")}</span>
                </Button>
              </AlertDialogTrigger>

              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>
                    {t("CANCEL_CONFIRM_TITLE")}
                  </AlertDialogTitle>
                  <AlertDialogDescription className="text-xs">
                    {t("CANCEL_CONFIRM_DESCRIPTION", {
                      orderNumber: order.order_number,
                    })}
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel
                    disabled={isCancelling}
                    className="h-9 px-4 text-xs font-medium"
                  >
                    {t("CANCEL_KEEP_BUTTON")}
                  </AlertDialogCancel>
                  <AlertDialogAction
                    variant="destructive"
                    onClick={handleCancel}
                    disabled={isCancelling}
                    className="h-9 px-4 text-xs font-medium"
                  >
                    {isCancelling && <Spinner className="size-3.5" />}
                    <span>{t("CANCEL_CONFIRM_BUTTON")}</span>
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        {canReorder && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isReordering}
            onClick={handleReorder}
            className="ms-auto h-8 w-fit px-3 text-xs font-medium shadow-xs"
          >
            {isReordering ? (
              <Spinner className="size-3.5" />
            ) : (
              <ShoppingBagIcon className="size-3.5" />
            )}
            <span>{t("REORDER_BUTTON")}</span>
          </Button>
        )}
      </div>
    </article>
  )
}
