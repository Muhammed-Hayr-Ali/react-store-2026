import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"

import { OrdersSummary } from "@/components/dashboard/orders/orders-summary"
import { OrdersTable } from "@/components/dashboard/orders/orders-table"
import { PERMISSIONS } from "@/lib/actions/role/types"
import {
  getOrdersDashboardStats,
  getOrdersList,
} from "@/lib/actions/orders"
import { APP_CONFIG } from "@/lib/config/app_config"
import { createMetadata } from "@/lib/config/metadata_generator"
import { createServerClient } from "@/lib/database/supabase/server"

interface PageProps {
  params: Promise<{ locale: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { locale } = await params
  const t = await getTranslations({ locale, namespace: "OrdersManagement" })

  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
    noindex: true,
  })
}

export default async function OrdersPage({ params }: PageProps) {
  const { locale } = await params
  if (locale !== "ar" && locale !== "en") notFound()

  const supabase = await createServerClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError) {
    console.error("[OrdersPage] Authentication check failed", {
      code: userError.code,
    })
    notFound()
  }
  if (!user) notFound()

  const { data: canManageOrders, error: permissionError } =
    await supabase.rpc("has_permission", {
      required_permission: PERMISSIONS.MANAGE_ORDERS,
    })
  if (permissionError) {
    console.error("[OrdersPage] Permission check failed", {
      code: permissionError.code,
    })
    notFound()
  }
  if (!canManageOrders) notFound()

  const [ordersResult, statsResult] = await Promise.all([
    getOrdersList({ search: "", page: 1, pageSize: 10 }),
    getOrdersDashboardStats(),
  ])
  if (!ordersResult.success || !statsResult.success) {
    console.error("[OrdersPage] Failed to load order dashboard data", {
      ordersError: ordersResult.success ? null : ordersResult.error,
      statsError: statsResult.success ? null : statsResult.error,
    })
    throw new Error("Could not load the orders dashboard.")
  }

  const t = await getTranslations({ locale, namespace: "OrdersManagement" })
  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <header>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
          {t("PAGE_TITLE")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("PAGE_DESCRIPTION")}
        </p>
      </header>
      <OrdersSummary stats={statsResult.data} locale={locale} />
      <OrdersTable initialData={ordersResult.data} />
    </main>
  )
}
