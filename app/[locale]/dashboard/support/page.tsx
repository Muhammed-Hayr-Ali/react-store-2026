import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { HeadsetIcon } from "lucide-react"

import { SupportSummary } from "@/components/dashboard/support/support-summary"
import { SupportTicketsTable } from "@/components/dashboard/support/support-tickets-table"
import {
  listAdminSupportTicketsAction,
  type AdminSupportTicketRow,
} from "@/lib/actions/support_tickets/admin"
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
    namespace: "SupportManagement",
  })
  return createMetadata({
    siteName: APP_CONFIG.NAME,
    title: t("META_TITLE"),
    description: t("META_DESCRIPTION"),
  })
}

export default async function Page({ params }: PageProps) {
  const canView = await hasPermission(PERMISSIONS.VIEW_SUPPORT_DASHBOARD)
  if (!canView) {
    notFound()
  }

  const { locale } = await params
  const t = await getTranslations({
    locale,
    namespace: "SupportManagement",
  })
  const errorT = await getTranslations({ locale, namespace: "ActionErrors" })

  const ticketsResult = await listAdminSupportTicketsAction()
  if (!ticketsResult.success) {
    throw new Error(
      errorT(getActionErrorKey(ticketsResult.error ?? "UNEXPECTED_ERROR"))
    )
  }

  const tickets: AdminSupportTicketRow[] = ticketsResult.data
  const openCount = tickets.filter((ticket) => ticket.status === "open").length
  const answeredCount = tickets.filter(
    (ticket) => ticket.status === "answered"
  ).length
  const closedCount = tickets.filter(
    (ticket) => ticket.status === "closed"
  ).length

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 px-2 py-4 md:px-4 md:py-6">
      <div className="flex flex-col gap-3 border-b border-border/40 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="flex size-7 items-center justify-center rounded-lg bg-secondary shadow-xs">
              <HeadsetIcon className="size-4 text-foreground" />
            </span>
            <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
              {t("PAGE_TITLE")}
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
            {t("PAGE_DESCRIPTION")}
          </p>
        </div>
      </div>

      <SupportSummary
        totalCount={tickets.length}
        openCount={openCount}
        answeredCount={answeredCount}
        closedCount={closedCount}
      />

      <SupportTicketsTable initialTickets={tickets} />
    </div>
  )
}