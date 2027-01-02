"use client"

/**
 * @file components/dashboard/orders/order-review-steps.tsx
 * @role Step views of the order review dialog (payment, address, items, dispatch).
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  ExternalLinkIcon,
  FileImageIcon,
  Loader2Icon,
  MapPinIcon,
  PhoneIcon,
  PrinterIcon,
  ReceiptIcon,
  ShoppingBagIcon,
  UserIcon,
} from "lucide-react"

import type { OrderWithItems } from "@/lib/actions/orders"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { cn } from "@/lib/utils"
import { StorageImage } from "@/components/shared/storage-image"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Spinner } from "@/components/ui/spinner"
import type { ThermalPaperWidth } from "./order-thermal-receipt"
import { CopyButton, StatusSelect } from "./order-review-parts"

export type Money = (amount: number) => string

export function PaymentStep({
  order,
  receipt,
  money,
}: {
  order: OrderWithItems
  receipt: { loading: boolean; url: string | null }
  money: Money
}) {
  const t = useTranslations("OrdersManagement")
  const [zoomed, setZoomed] = React.useState(false)

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
            <ReceiptIcon className="size-4" />
          </span>
          {t("STEP_PAYMENT_HEADING")}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
          {receipt.url && (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 rounded-full bg-muted/60 px-3.5 text-[11px] hover:bg-muted"
            >
              <a href={receipt.url} target="_blank" rel="noopener noreferrer">
                <ExternalLinkIcon className="size-3" />
                {t("OPEN_FULL_RECEIPT")}
              </a>
            </Button>
          )}
          <div className="tabular-nums">
            <span className="text-muted-foreground">
              {t("EXPECTED_AMOUNT_LABEL")}:{" "}
            </span>
            <bdi className="text-sm font-bold">{money(order.total_amount)}</bdi>
          </div>
        </div>
      </div>

      {order.payment_reference && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/40 px-4 py-2.5">
          <span className="text-muted-foreground">
            {t("TRANSACTION_REF_LABEL")}:
          </span>
          <div className="flex items-center gap-1.5">
            <code dir="ltr" className="font-mono text-[11px] font-semibold">
              {order.payment_reference}
            </code>
            <CopyButton
              value={order.payment_reference}
              label={t("COPY_REF_ARIA")}
            />
          </div>
        </div>
      )}

      {!order.payment_receipt_url ? (
        <p className="m-0 rounded-2xl bg-muted/40 px-4 py-3 text-muted-foreground">
          {t("NO_RECEIPT_REQUIRED_NOTE")}
        </p>
      ) : receipt.loading ? (
        <div className="flex h-56 items-center justify-center">
          <Spinner className="size-5" />
        </div>
      ) : receipt.url ? (
        <div className="flex justify-center">
          <StorageImage
            src={receipt.url}
            alt="Payment Receipt"
            width={640}
            height={800}
            unoptimized
            onClick={() => setZoomed((prev) => !prev)}
            className={cn(
              "h-auto w-auto max-w-full rounded-2xl object-cover object-center transition-all",
              zoomed
                ? "max-h-[65dvh] cursor-zoom-out"
                : "max-h-[38dvh] cursor-zoom-in"
            )}
          />
        </div>
      ) : (
        <p className="m-0 flex items-center gap-2 rounded-2xl bg-muted/40 px-4 py-3 text-muted-foreground">
          <FileImageIcon className="size-4" />
          {t("RECEIPT_UNAVAILABLE")}
        </p>
      )}
    </div>
  )
}

export function AddressStep({
  order,
  addressLine,
}: {
  order: OrderWithItems
  addressLine: string
}) {
  const t = useTranslations("OrdersManagement")

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5 text-sm font-semibold">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted/60 text-primary">
            <MapPinIcon className="size-4" />
          </span>
          {t("CUSTOMER_AND_ADDRESS_TITLE")}
        </div>
        <Badge variant="secondary" className="rounded-full text-[11px]">
          {order.city}
          {order.area ? ` — ${order.area}` : ""}
        </Badge>
      </div>

      <div className="space-y-2.5 rounded-2xl bg-muted/40 px-4 py-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <p className="m-0 flex items-center gap-1.5 font-medium">
            <UserIcon className="size-3.5 shrink-0 text-muted-foreground" />
            <span className="truncate">{order.customer_name}</span>
          </p>
          <p className="m-0 flex items-center gap-1.5 text-muted-foreground">
            <PhoneIcon className="size-3.5 shrink-0" />
            <bdi dir="ltr">{formatPhoneDisplay(order.customer_phone)}</bdi>
          </p>
        </div>

        <p className="m-0 leading-relaxed text-foreground/90">{addressLine}</p>
      </div>

      {order.delivery_notes && (
        <p className="m-0 rounded-2xl bg-muted/40 px-4 py-3 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">
            {t("DELIVERY_NOTES_LABEL")}:{" "}
          </span>
          {order.delivery_notes}
        </p>
      )}
    </div>
  )
}

export function ItemsStep({
  order,
  checked,
  onChange,
  money,
}: {
  order: OrderWithItems
  checked: Record<string, boolean>
  onChange: React.Dispatch<React.SetStateAction<Record<string, boolean>>>
  money: Money
}) {
  const t = useTranslations("OrdersManagement")

  const total = order.items.length
  const packedItems = order.items.filter((item) => checked[item.id])
  const packed = packedItems.length

  const packedSubtotal = packedItems.reduce(
    (sum, item) => sum + item.line_total,
    0
  )
  const deliveryFee = order.delivery_fee ?? 0

  const toggle = (id: string) =>
    onChange((prev) => ({ ...prev, [id]: !prev[id] }))

  const toggleAll = (value: boolean) =>
    onChange(
      value
        ? Object.fromEntries(order.items.map((item) => [item.id, true]))
        : {}
    )

  return (
    <div className="space-y-3 text-xs">
      <div className="flex items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3">
        <label className="flex cursor-pointer items-center gap-2.5 font-semibold">
          <Checkbox
            checked={total > 0 && packed === total}
            onCheckedChange={(value) => toggleAll(Boolean(value))}
          />
          {t("SELECT_ALL_ITEMS_LABEL")}
        </label>
        <span className="shrink-0 font-semibold text-muted-foreground tabular-nums">
          {t("PACKED_ITEMS_COUNTER", { checked: packed, total })}
        </span>
      </div>

      <div>
        <ul className="m-0 list-none divide-y divide-border/40 p-0">
          {order.items.map((item) => {
            const isChecked = Boolean(checked[item.id])

            return (
              <li key={item.id}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-3 px-4 py-2.5 transition-colors",
                    isChecked
                      ? "text-emerald-800 dark:text-emerald-300"
                      : "hover:bg-muted/25"
                  )}
                >
                  <Checkbox
                    checked={isChecked}
                    onCheckedChange={() => toggle(item.id)}
                  />

                  <div className="flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted/60">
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
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate font-medium">
                      {item.product_name}
                    </p>
                    <p className="m-0 text-[11px] text-muted-foreground tabular-nums">
                      {item.variant_name ? `${item.variant_name} • ` : ""}
                      <bdi>{money(item.unit_price)}</bdi> × {item.quantity}
                    </p>
                  </div>

                  <bdi className="shrink-0 font-semibold tabular-nums">
                    {money(item.line_total)}
                  </bdi>
                </label>
              </li>
            )
          })}
        </ul>
      </div>

      <div className="sticky bottom-0 -mb-4 bg-background pt-2 pb-4">
        <div className="space-y-1.5 rounded-2xl bg-muted/40 px-4 py-3">
          <Row label={t("SUBTOTAL_LABEL")} value={money(packedSubtotal)} />
          <Row
            label={t("DELIVERY_FEE_LABEL")}
            value={deliveryFee > 0 ? money(deliveryFee) : t("FREE_DELIVERY")}
          />
          <div className="border-t border-border/50 pt-2 text-sm font-bold">
            <Row
              label={t("TOTAL_LABEL")}
              value={money(packedSubtotal + deliveryFee)}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export function DispatchStep({
  order,
  addressLine,
  paperWidth,
  onPaperWidthChange,
  onPrint,
  money,
}: {
  order: OrderWithItems
  addressLine: string
  paperWidth: ThermalPaperWidth
  onPaperWidthChange: (width: ThermalPaperWidth) => void
  onPrint: () => Promise<void>
  money: Money
}) {
  const t = useTranslations("OrdersManagement")
  const [printing, setPrinting] = React.useState(false)

  const print = async () => {
    setPrinting(true)
    try {
      await onPrint()
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div className="space-y-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3.5">
        <div className="space-y-1">
          <p className="m-0 font-semibold">{t("STAGE_SHIPPED_TITLE")}</p>
          <p className="m-0 text-[11px] text-muted-foreground">
            {t("STAGE_SHIPPED_PRINT_HINT")}
          </p>
        </div>

        <StatusSelect
          value={paperWidth}
          options={["80mm", "58mm"] as const}
          ariaLabel={t("PAPER_WIDTH_ARIA")}
          className="w-28 shrink-0 bg-background"
          onChange={onPaperWidthChange}
        />

        <Button
          type="button"
          onClick={print}
          disabled={printing}
          aria-busy={printing}
          className="h-11 w-full gap-2 rounded-full text-sm font-semibold shadow-none transition-transform active:scale-[0.98] disabled:opacity-80"
        >
          {printing ? (
            <Loader2Icon aria-hidden className="size-5 animate-spin" />
          ) : (
            <PrinterIcon aria-hidden className="size-5" />
          )}
          {t("PRINT_THERMAL_RECEIPT_BUTTON")}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-muted/40 px-4 py-3">
        <div className="space-y-0.5">
          <p className="m-0 font-semibold">{t("DELIVERY_HANDOFF_TITLE")}</p>
          <p className="m-0 text-[11px] text-muted-foreground">
            {order.customer_name} • {addressLine}
          </p>
        </div>
        <bdi className="text-sm font-bold tabular-nums">
          {money(order.total_amount)}
        </bdi>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <bdi className="tabular-nums">{value}</bdi>
    </div>
  )
}
