import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { ShoppingBagIcon } from "lucide-react"

import { OrdersTable } from "@/components/dashboard/orders/orders-table"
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
  const { total, pending, active, delivered } = summaryResult.data
  const hasSummary =
    total > 0 || pending > 0 || active > 0 || delivered > 0

  return (
    <OrdersTable
      data={orders}
      initialIsMobile={isMobile}
      header={
        <div className="flex flex-col gap-3 pb-1 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-full bg-background text-foreground">
                <ShoppingBagIcon className="size-4" />
              </span>
              <h1 className="text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
                {t("PAGE_TITLE")}
              </h1>
            </div>

            {hasSummary ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground tabular-nums">
                <span>
                  <span className="font-semibold text-foreground">
                    {total.toLocaleString(locale)}
                  </span>{" "}
                  {t("FILTER_ALL")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-amber-600 dark:text-amber-400">
                    {pending.toLocaleString(locale)}
                  </span>{" "}
                  {t("FILTER_PENDING")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-blue-600 dark:text-blue-400">
                    {active.toLocaleString(locale)}
                  </span>{" "}
                  {t("FILTER_ACTIVE")}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {delivered.toLocaleString(locale)}
                  </span>{" "}
                  {t("FILTER_DELIVERED")}
                </span>
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-muted-foreground">
                {t("PAGE_SUBTITLE")}
              </p>
            )}
          </div>
        </div>
      }
    />
  )
}