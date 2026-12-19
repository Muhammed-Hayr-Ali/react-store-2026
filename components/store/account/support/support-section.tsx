/**
 * @file components/store/account/support/support-section.tsx
 * @role Server component that fetches authenticated user's support tickets and orders, rendering SupportSectionClient.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { redirect } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { AlertCircleIcon } from "lucide-react"

import { listSupportTicketsAction } from "@/lib/actions/support_tickets"
import { getUserOrders } from "@/lib/actions/orders"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { SupportSectionClient } from "./support-section-client"

export async function SupportSection() {
  const [ticketsResult, ordersResult] = await Promise.all([
    listSupportTicketsAction(),
    getUserOrders(),
  ])

  if (!ticketsResult.success) {
    if (
      ticketsResult.error === "AUTH_REQUIRED" ||
      ticketsResult.error === "PERMISSION_DENIED"
    ) {
      redirect(APP_ROUTES.AUTH.LOGIN)
    }

    const tErrors = await getTranslations("ActionErrors")
    const message = tErrors(getActionErrorKey(ticketsResult.error))

    return (
      <div className="w-full px-2 md:px-6 lg:px-8">
        <Alert variant="destructive">
          <AlertCircleIcon className="size-4 shrink-0" />
          <AlertDescription className="text-xs">{message}</AlertDescription>
        </Alert>
      </div>
    )
  }

  const orderOptions = ordersResult.success
    ? ordersResult.data.map((order) => ({
        id: order.id,
        order_number: order.order_number,
        created_at: order.created_at,
      }))
    : []

  return (
    <SupportSectionClient
      initialTickets={ticketsResult.data}
      orderOptions={orderOptions}
    />
  )
}