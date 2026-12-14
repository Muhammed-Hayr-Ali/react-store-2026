"use client"

/**
 * @file components/store/account/orders/orders-section-client.tsx
 * @role Client UI for customer order history with status filter pills, empty state, and order cards.
 * @inputs initialOrders: OrderWithItems[]
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { PackageIcon, ShoppingBagIcon } from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import type { OrderStatus, OrderWithItems } from "@/lib/actions/orders"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { OrderCard } from "./order-card"
import { OrderDetailsDialog } from "./order-details-dialog"

interface OrdersSectionClientProps {
  initialOrders: OrderWithItems[]
}

type OrderFilterTab = "all" | "active" | "delivered" | "cancelled"

const ACTIVE_STATUSES = new Set<OrderStatus>([
  "pending",
  "confirmed",
  "processing",
  "shipped",
])

export function OrdersSectionClient({
  initialOrders,
}: OrdersSectionClientProps) {
  const t = useTranslations("Orders")
  const [cancelledIds, setCancelledIds] = React.useState<Set<string>>(
    () => new Set()
  )
  const [activeTab, setActiveTab] = React.useState<OrderFilterTab>("all")
  const [selectedOrderId, setSelectedOrderId] = React.useState<string | null>(
    null
  )

  const orders = React.useMemo(
    () =>
      initialOrders.map((order) =>
        cancelledIds.has(order.id)
          ? { ...order, status: "cancelled" as const }
          : order
      ),
    [initialOrders, cancelledIds]
  )

  const selectedOrder = React.useMemo(
    () =>
      selectedOrderId
        ? (orders.find((order) => order.id === selectedOrderId) ?? null)
        : null,
    [orders, selectedOrderId]
  )

  const handleOrderCancelled = React.useCallback((orderId: string) => {
    setCancelledIds((prev) => {
      const next = new Set(prev)
      next.add(orderId)
      return next
    })
  }, [])

  const counts = React.useMemo(() => {
    let active = 0
    let delivered = 0
    let cancelled = 0

    for (const order of orders) {
      if (ACTIVE_STATUSES.has(order.status)) active += 1
      else if (order.status === "delivered") delivered += 1
      else if (order.status === "cancelled") cancelled += 1
    }

    return {
      all: orders.length,
      active,
      delivered,
      cancelled,
    }
  }, [orders])

  const filteredOrders = React.useMemo(() => {
    if (activeTab === "all") return orders
    if (activeTab === "active") {
      return orders.filter((o) => ACTIVE_STATUSES.has(o.status))
    }
    return orders.filter((o) => o.status === activeTab)
  }, [orders, activeTab])

  const hasAnyOrders = orders.length > 0

  const filterTabs: { key: OrderFilterTab; label: string; count: number }[] = [
    { key: "all", label: t("FILTER_ALL"), count: counts.all },
    { key: "active", label: t("FILTER_ACTIVE"), count: counts.active },
    { key: "delivered", label: t("FILTER_DELIVERED"), count: counts.delivered },
    { key: "cancelled", label: t("FILTER_CANCELLED"), count: counts.cancelled },
  ]

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      {/* الترويسة */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground">{t("SUBTITLE")}</p>
        </div>

        {hasAnyOrders && (
          <Button
            variant="outline"
            type="button"
            size="sm"
            className="h-9 w-fit px-4 text-xs font-medium"
            asChild
          >
            <Link href={APP_ROUTES.HOME}>
              <PackageIcon className="size-3.5" />
              <span>{t("CONTINUE_SHOPPING")}</span>
            </Link>
          </Button>
        )}
      </div>

      {!hasAnyOrders ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-muted/20 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <ShoppingBagIcon className="size-5" />
          </div>
          <h2 className="mt-3.5 text-sm font-semibold text-foreground">
            {t("EMPTY_TITLE")}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {t("EMPTY_DESCRIPTION")}
          </p>
          <div className="mt-5">
            <Button
              type="button"
              size="sm"
              className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
              asChild
            >
              <Link href={APP_ROUTES.HOME}>
                <PackageIcon className="size-3.5" />
                <span>{t("CONTINUE_SHOPPING")}</span>
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {/* أزرار التصفية */}
          <div
            role="tablist"
            aria-label={t("FILTER_ARIA")}
            className="flex flex-wrap items-center gap-2"
          >
            {filterTabs.map((tab) => {
              const isSelected = activeTab === tab.key
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setActiveTab(tab.key)}
                  className={cn(
                    "inline-flex h-8 items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground shadow-2xs"
                      : "border-border/70 bg-card text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                  )}
                >
                  <span>{tab.label}</span>
                  <span
                    className={cn(
                      "py-0.2 rounded-full px-1.5 text-[10px] tabular-nums",
                      isSelected
                        ? "bg-primary-foreground/20 text-primary-foreground"
                        : "bg-muted text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              )
            })}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-muted/20 px-6 py-12 text-center">
              <p className="text-xs text-muted-foreground">
                {t("EMPTY_FILTER_DESCRIPTION")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredOrders.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  onViewDetails={() => setSelectedOrderId(order.id)}
                  onCancelled={handleOrderCancelled}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <OrderDetailsDialog
        order={selectedOrder}
        open={selectedOrder !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedOrderId(null)
        }}
        onCancelled={handleOrderCancelled}
      />
    </div>
  )
}
