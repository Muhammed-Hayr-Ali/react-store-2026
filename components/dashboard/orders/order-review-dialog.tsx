"use client"

/**
 * @file components/dashboard/orders/order-review-dialog.tsx
 * @role Admin dialog to inspect order items, delivery address, Sham Cash receipt screenshot, and update order/payment statuses.
 */

import * as React from "react"
import Image from "next/image"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileImageIcon,
  MapPinIcon,
  PhoneIcon,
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
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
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
  const [isSaving, setIsSaving] = React.useState(false)
  const [copiedRef, setCopiedRef] = React.useState(false)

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

  async function handleSave() {
    if (!order || !canUpdateOrder || isSaving) return

    setIsSaving(true)
    try {
      const result = await updateAdminOrderStatus({
        order_id: order.id,
        status,
        payment_status: paymentStatus,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      onOrderUpdated(order.id, status, paymentStatus)
      toast.success(t("ORDER_UPDATED_SUCCESS"))
      onOpenChange(false)
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="gap-0 overflow-hidden p-0 text-start sm:max-w-3xl"
      >
        <DialogHeader className="border-b border-border/60 py-4 ps-6 pe-12 text-start">
          <div className="flex flex-wrap items-center gap-2">
            <DialogTitle className="font-mono text-base font-semibold">
              #{order.order_number}
            </DialogTitle>
            <Badge variant="outline" className="text-[11px] font-normal">
              {t(`PAYMENT_${order.payment_method.toUpperCase()}`)}
            </Badge>
          </div>
          <DialogDescription className="text-xs">
            {format.dateTime(new Date(order.created_at), {
              dateStyle: "long",
              timeStyle: "short",
            })}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea
          dir={dir}
          className={`*:data-[slot=scroll-area-viewport]:max-h-[calc(88dvh-8.5rem)] ${SCROLL_AREA}`}
        >
          <div className="space-y-5 px-6 py-5">
            <div className="grid grid-cols-1 gap-4 rounded-xl border border-border/70 bg-muted/30 p-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {t("ORDER_STATUS_LABEL")}
                </Label>
                <Select
                  value={status}
                  disabled={!canUpdateOrder || isSaving}
                  onValueChange={(v) => setStatus(v as OrderStatus)}
                >
                  <SelectTrigger className="h-9 bg-background text-xs">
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

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  {t("PAYMENT_STATUS_LABEL")}
                </Label>
                <Select
                  value={paymentStatus}
                  disabled={!canUpdateOrder || isSaving}
                  onValueChange={(v) => setPaymentStatus(v as PaymentStatus)}
                >
                  <SelectTrigger className="h-9 bg-background text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PAYMENT_STATUSES.map((ps) => (
                      <SelectItem key={ps} value={ps} className="text-xs">
                        {t(`PAYMENT_STATUS_${ps.toUpperCase()}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {(order.payment_receipt_url || order.payment_reference) && (
              <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                    <ReceiptIcon className="size-4 text-primary" />
                    <span>{t("SHAM_CASH_RECEIPT_SECTION")}</span>
                  </div>

                  {receiptUrl && (
                    <Button
                      asChild
                      variant="outline"
                      size="sm"
                      className="h-7 gap-1.5 px-2.5 text-[11px]"
                    >
                      <a
                        href={receiptUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLinkIcon className="size-3" />
                        <span>{t("OPEN_FULL_RECEIPT")}</span>
                      </a>
                    </Button>
                  )}
                </div>

                {order.payment_reference && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/60 bg-background px-3 py-2 text-xs">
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

                {loadingReceipt ? (
                  <div className="flex h-44 items-center justify-center rounded-xl border border-border/60 bg-muted/30">
                    <Spinner className="size-5" />
                  </div>
                ) : receiptUrl ? (
                  <div className="relative flex max-h-80 justify-center overflow-hidden rounded-xl border border-border/70 bg-muted/20 p-2">
                    <Image
                      src={receiptUrl}
                      alt="Payment Receipt"
                      width={480}
                      height={360}
                      unoptimized
                      className="max-h-76 w-auto rounded-lg object-contain"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                    <FileImageIcon className="size-4" />
                    <span>{t("RECEIPT_UNAVAILABLE")}</span>
                  </div>
                )}
              </div>
            )}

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

            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-foreground">
                {t("ORDER_ITEMS_TITLE")} ({order.items.length})
              </h3>
              <ul className="divide-y divide-border/60 rounded-xl border border-border/70 bg-card">
                {order.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border/60 bg-muted/30">
                        {item.image_url ? (
                          <Image
                            src={item.image_url}
                            alt={item.product_name}
                            width={40}
                            height={40}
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
                          {item.variant_name ? `${item.variant_name} • ` : ""}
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
            </div>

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
          <ScrollBar orientation="vertical" className="my-3 w-1.5 p-0" />
        </ScrollArea>

        <DialogFooter className="border-t border-border/60 bg-muted/20 px-6 py-3">
          <Button
            type="button"
            variant="outline"
            disabled={isSaving}
            onClick={() => onOpenChange(false)}
            className="h-9 px-4 text-xs font-medium"
          >
            {t("CLOSE_BUTTON")}
          </Button>
          {canUpdateOrder && (
            <Button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="h-9 px-5 text-xs font-medium"
            >
              {isSaving && <Spinner className="size-3.5" />}
              <span>{t("SAVE_CHANGES_BUTTON")}</span>
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
