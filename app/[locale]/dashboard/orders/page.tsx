import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ShoppingBagIcon } from "lucide-react"

import { OrdersTable } from "@/components/dashboard/orders/orders-table"
import { OrdersSummary } from "@/components/dashboard/orders/orders-summary"
import { getAdminOrders } from "@/lib/actions/orders/queries/get-admin-orders"
import { getOrdersSummary } from "@/lib/actions/orders/queries/get-orders-summary"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"

interface PageProps {
  params: Promise<{
    locale: string
  }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "OrdersManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("PAGE_TITLE"),
    description: t("PAGE_SUBTITLE"),
  })
}

export default async function DashboardOrdersPage({ params }: PageProps) {
  const canView = await hasPermission([
    PERMISSIONS.VIEW_ORDERS_DASHBOARD,
    PERMISSIONS.READ_ORDERS,
    PERMISSIONS.MANAGE_ORDERS,
  ])
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })
  const t = await getTranslations({
    locale,
    namespace: "OrdersManagement",
  })

  const [pageDataResult, summaryResult] = await Promise.all([
    getAdminOrders(),
    getOrdersSummary(),
  ])

  if (!pageDataResult.success) {
    throw new Error(
      errorT(getActionErrorKey(pageDataResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  if (!summaryResult.success) {
    throw new Error(
      errorT(getActionErrorKey(summaryResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const { orders, isMobile } = pageDataResult.data

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <ShoppingBagIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t("PAGE_SUBTITLE")}
          </p>
        </div>
      </div>

      <OrdersSummary
        summary={summaryResult.data}
        totalLabel={t("FILTER_ALL")}
        pendingLabel={t("FILTER_PENDING")}
        activeLabel={t("FILTER_ACTIVE")}
        deliveredLabel={t("FILTER_DELIVERED")}
      />

      <OrdersTable data={orders} initialIsMobile={isMobile} />
    </div>
  )
}
