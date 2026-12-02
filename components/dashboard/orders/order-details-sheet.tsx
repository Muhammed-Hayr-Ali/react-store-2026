"use client"

import Image from "next/image"
import { useState } from "react"
import { toast } from "sonner"
import { useLocale, useTranslations } from "next-intl"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { updateOrderStatus } from "@/lib/actions/orders"
import { getSiteAssetUrl } from "@/lib/database/supabase/storage"
import {
  OrderStatusSchema,
  type OrderDetails,
  type OrderPaymentStatus,
  type OrderStatus,
} from "@/lib/validations/orders/schemas"

const ORDER_STATUSES = OrderStatusSchema.options
const STATUS_LABEL_KEYS: Record<OrderStatus, string> = {
  pending: "STATUS_PENDING",
  confirmed: "STATUS_CONFIRMED",
  processing: "STATUS_PROCESSING",
  shipped: "STATUS_SHIPPED",
  delivered: "STATUS_DELIVERED",
  cancelled: "STATUS_CANCELLED",
}
const PAYMENT_LABEL_KEYS: Record<OrderPaymentStatus, string> = {
  pending: "PAYMENT_PENDING",
  paid: "PAYMENT_PAID",
  failed: "PAYMENT_FAILED",
  refunded: "PAYMENT_REFUNDED",
}

interface OrderDetailsSheetProps {
  order: OrderDetails | null
  orderNumber: string | null
  open: boolean
  loading: boolean
  loadError: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (order: OrderDetails) => void
}

export function OrderDetailsSheet({
  order,
  orderNumber,
  open,
  loading,
  loadError,
  onOpenChange,
  onUpdated,
}: OrderDetailsSheetProps) {
  const t = useTranslations("OrdersManagement")
  const locale = useLocale()
  const [saving, setSaving] = useState(false)

  const updateStatus = async (status: OrderStatus) => {
    if (!order || status === order.status || saving) return
    setSaving(true)
    try {
      const result = await updateOrderStatus({
        orderId: order.id,
        status,
        adminNotes: order.admin_notes,
      })
      if (!result.success) {
        toast.error(t("UPDATE_ERROR"))
        return
      }

      onUpdated(result.data)
      toast.success(t("UPDATE_SUCCESS"))
    } catch {
      toast.error(t("UPDATE_ERROR"))
    } finally {
      setSaving(false)
    }
  }

  const formatMoney = (amount: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency: order?.currency_code ?? "USD",
    }).format(amount)

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={locale === "ar" ? "left" : "right"}
        className="w-full gap-0 sm:max-w-xl"
      >
        <SheetHeader>
          <SheetTitle>
            {order?.order_number ?? orderNumber ?? t("DETAILS_TITLE")}
          </SheetTitle>
          <SheetDescription>{t("DETAILS_DESCRIPTION")}</SheetDescription>
        </SheetHeader>
        <Separator />
        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {loading && <p role="status">{t("LOADING_DETAILS")}</p>}
          {loadError && (
            <p role="alert" className="text-destructive">
              {t("LOAD_ERROR")}
            </p>
          )}
          {order && (
            <>
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="font-semibold">{t("CUSTOMER_SECTION")}</h3>
                  <Badge variant="outline">
                    {t(STATUS_LABEL_KEYS[order.status])}
                  </Badge>
                </div>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t("CUSTOMER_NAME")}</dt>
                    <dd>{order.customer_name || t("NOT_PROVIDED")}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("CUSTOMER_PHONE")}</dt>
                    <dd dir="ltr">{order.customer_phone || t("NOT_PROVIDED")}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("CUSTOMER_EMAIL")}</dt>
                    <dd dir="ltr" className="break-all">
                      {order.customer_email || t("NOT_PROVIDED")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("SHIPPING_ADDRESS")}</dt>
                    <dd>{order.shipping_address || t("NOT_PROVIDED")}</dd>
                  </div>
                </dl>
              </section>

              <Separator />

              <section className="space-y-3">
                <h3 className="font-semibold">{t("PAYMENT_SECTION")}</h3>
                <dl className="grid gap-2 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-muted-foreground">{t("PAYMENT_METHOD")}</dt>
                    <dd>
                      {order.payment_method === "cash_on_delivery"
                        ? t("CASH_ON_DELIVERY")
                        : order.payment_method}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("PAYMENT_STATUS")}</dt>
                    <dd>{t(PAYMENT_LABEL_KEYS[order.payment_status])}</dd>
                  </div>
                  <div>
                    <dt className="text-muted-foreground">{t("ORDER_TOTAL")}</dt>
                    <dd>{formatMoney(order.total_amount)}</dd>
                  </div>
                </dl>
              </section>

              <Separator />

              <section className="space-y-3">
                <h3 className="font-semibold">{t("ITEMS_SECTION")}</h3>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("ITEM_NAME")}</TableHead>
                        <TableHead>{t("QUANTITY")}</TableHead>
                        <TableHead>{t("UNIT_PRICE")}</TableHead>
                        <TableHead>{t("LINE_TOTAL")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {order.items.map((item) => {
                        const imageUrl = getSiteAssetUrl(item.image_url)
                        return (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                {imageUrl && (
                                  <Image
                                    src={imageUrl}
                                    alt={item.product_name}
                                    width={40}
                                    height={40}
                                    unoptimized
                                    className="size-10 rounded-md object-cover"
                                  />
                                )}
                                <span>
                                  {item.product_name}
                                  {item.variant_name && (
                                    <span className="block text-muted-foreground">
                                      {item.variant_name}
                                    </span>
                                  )}
                                </span>
                              </div>
                            </TableCell>
                            <TableCell>{item.quantity}</TableCell>
                            <TableCell>{formatMoney(item.unit_price)}</TableCell>
                            <TableCell>{formatMoney(item.line_total)}</TableCell>
                          </TableRow>
                        )
                      })}
                      {order.items.length === 0 && (
                        <TableRow>
                          <TableCell
                            colSpan={4}
                            className="text-center text-muted-foreground"
                          >
                            {t("NO_ITEMS")}
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </div>
              </section>

              {order.admin_notes && (
                <>
                  <Separator />
                  <section className="space-y-2">
                    <h3 className="font-semibold">{t("ADMIN_NOTES")}</h3>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">
                      {order.admin_notes}
                    </p>
                  </section>
                </>
              )}

              <Separator />
              <section className="space-y-3">
                <h3 className="font-semibold">{t("UPDATE_STATUS")}</h3>
                <Select
                  value={order.status}
                  onValueChange={(value) => {
                    const parsed = OrderStatusSchema.safeParse(value)
                    if (parsed.success) void updateStatus(parsed.data)
                  }}
                  disabled={saving}
                >
                  <SelectTrigger aria-label={t("UPDATE_STATUS")}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ORDER_STATUSES.map((status) => (
                      <SelectItem key={status} value={status}>
                        {t(STATUS_LABEL_KEYS[status])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {saving && <p role="status">{t("SAVING")}</p>}
              </section>
            </>
          )}
        </div>
        <div className="p-6 pt-0">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
          >
            {t("CLOSE")}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
