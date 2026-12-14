/**
 * @file components/store/account/orders/orders-section.tsx
 * @role Server component that fetches authenticated user's orders and renders OrdersSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { getUserOrders } from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { OrdersSectionClient } from "@/components/store/account/orders/orders-section-client"

export async function OrdersSection() {
  const result = await getUserOrders()

  if (!result.success) {
    if (
      result.error === "AUTH_REQUIRED" ||
      result.error === "PERMISSION_DENIED"
    ) {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = tErrors(getActionErrorKey(result.error))

    return (
      <div className="w-full px-2 md:px-6 lg:px-8">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">{message}</AlertDescription>
        </Alert>
      </div>
    )
  }

  return <OrdersSectionClient initialOrders={result.data} />
}