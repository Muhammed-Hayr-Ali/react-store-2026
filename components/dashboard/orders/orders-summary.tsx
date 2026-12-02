import { getTranslations } from "next-intl/server"

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import type { OrdersDashboardStats } from "@/lib/validations/orders/schemas"

interface OrdersSummaryProps {
  stats: OrdersDashboardStats
  locale: "ar" | "en"
}

export async function OrdersSummary({ stats, locale }: OrdersSummaryProps) {
  const t = await getTranslations("OrdersManagement")
  const numberFormat = new Intl.NumberFormat(locale)
  const revenue = stats.revenue.length
    ? stats.revenue.map(({ currencyCode, amount }) =>
        new Intl.NumberFormat(locale, {
          style: "currency",
          currency: currencyCode,
          maximumFractionDigits: 2,
        }).format(amount)
      )
    : [t("NO_REVENUE")]

  const cards = [
    { title: t("PENDING_ORDERS"), value: numberFormat.format(stats.pendingOrders) },
    { title: t("IN_PROGRESS_ORDERS"), value: numberFormat.format(stats.inProgressOrders) },
    { title: t("DELIVERED_ORDERS"), value: numberFormat.format(stats.deliveredOrders) },
    { title: t("TOTAL_REVENUE"), value: revenue.join(" · ") },
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map(({ title, value }) => (
        <Card key={title}>
          <CardHeader>
            <CardTitle>{title}</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-xl font-semibold tabular-nums">{value}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
