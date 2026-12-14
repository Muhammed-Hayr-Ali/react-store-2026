/**
 * @file app/[locale]/dashboard/orders/page.tsx
 * @role Admin dashboard page for managing customer orders and verifying Sham Cash receipts.
 */

import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getAdminOrders } from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { OrdersTable } from "@/components/dashboard/orders/orders-table"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OrdersManagement")
  return {
    title: t("PAGE_TITLE"),
    description: t("PAGE_SUBTITLE"),
  }
}

export default async function DashboardOrdersPage() {
  const t = await getTranslations("OrdersManagement")
  const result = await getAdminOrders()

  if (!result.success) {
    if (result.error === "AUTH_REQUIRED") {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    return (
      <div className="p-4 sm:p-6">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">
            {tErrors(getActionErrorKey(result.error))}
          </AlertDescription>
        </Alert>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6 p-4 sm:p-6">
      <div className="space-y-1">
        <h1 className="text-lg font-bold tracking-tight text-foreground sm:text-xl">
          {t("PAGE_TITLE")}
        </h1>
        <p className="text-xs text-muted-foreground">{t("PAGE_SUBTITLE")}</p>
      </div>

      <OrdersTable data={result.data} />
    </div>
  )
}