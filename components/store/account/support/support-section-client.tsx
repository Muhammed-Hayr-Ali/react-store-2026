"use client"

/**
 * @file components/store/account/support/support-section-client.tsx
 * @role Client UI for customer support tickets with status filter pills, empty state, ticket cards, and modals.
 * @inputs initialTickets: SupportTicketRow[], orderOptions?: SupportOrderOption[]
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { HeadphonesIcon, PlusIcon } from "lucide-react"

import type {
  SupportTicketRow,
  SupportTicketStatus,
} from "@/lib/actions/support_tickets"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { TicketCard } from "./ticket-card"
import {
  CreateTicketDialog,
  type SupportOrderOption,
} from "./create-ticket-dialog"
import { TicketDetailsDialog } from "./ticket-details-dialog"

interface SupportSectionClientProps {
  initialTickets: SupportTicketRow[]
  orderOptions?: SupportOrderOption[]
}

type TicketFilterTab = "all" | SupportTicketStatus

export function SupportSectionClient({
  initialTickets,
  orderOptions = [],
}: SupportSectionClientProps) {
  const t = useTranslations("Support")
  const [tickets, setTickets] =
    React.useState<SupportTicketRow[]>(initialTickets)
  const [activeTab, setActiveTab] = React.useState<TicketFilterTab>("all")
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(
    null
  )
  const [createOpen, setCreateOpen] = React.useState(false)

  const selectedTicket = React.useMemo(
    () =>
      selectedTicketId
        ? (tickets.find((ticket) => ticket.id === selectedTicketId) ?? null)
        : null,
    [tickets, selectedTicketId]
  )

  const handleTicketCreated = React.useCallback((ticket: SupportTicketRow) => {
    setTickets((prev) => [ticket, ...prev])
    setSelectedTicketId(ticket.id)
  }, [])

  const handleTicketClosed = React.useCallback((ticketId: string) => {
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === ticketId ? { ...ticket, status: "closed" } : ticket
      )
    )
  }, [])

  const handleTicketUpdated = React.useCallback((updated: SupportTicketRow) => {
    setTickets((prev) =>
      prev.map((ticket) => (ticket.id === updated.id ? updated : ticket))
    )
  }, [])

  const counts = React.useMemo(() => {
    let open = 0
    let answered = 0
    let closed = 0

    for (const ticket of tickets) {
      if (ticket.status === "open") open += 1
      else if (ticket.status === "answered") answered += 1
      else if (ticket.status === "closed") closed += 1
    }

    return {
      all: tickets.length,
      open,
      answered,
      closed,
    }
  }, [tickets])

  const filteredTickets = React.useMemo(() => {
    if (activeTab === "all") return tickets
    return tickets.filter((t) => t.status === activeTab)
  }, [tickets, activeTab])

  const hasAnyTickets = tickets.length > 0

  const filterTabs: { key: TicketFilterTab; label: string; count: number }[] = [
    { key: "all", label: t("FILTER_ALL"), count: counts.all },
    { key: "open", label: t("FILTER_OPEN"), count: counts.open },
    { key: "answered", label: t("FILTER_ANSWERED"), count: counts.answered },
    { key: "closed", label: t("FILTER_CLOSED"), count: counts.closed },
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

        <Button
          type="button"
          size="sm"
          onClick={() => setCreateOpen(true)}
          className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
        >
          <PlusIcon className="size-3.5" />
          <span>{t("NEW_TICKET_BUTTON")}</span>
        </Button>
      </div>

      {!hasAnyTickets ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-muted/20 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <HeadphonesIcon className="size-5" />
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
              onClick={() => setCreateOpen(true)}
              className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
            >
              <PlusIcon className="size-3.5" />
              <span>{t("NEW_TICKET_BUTTON")}</span>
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

          {filteredTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-border/80 bg-muted/20 px-6 py-12 text-center">
              <p className="text-xs text-muted-foreground">
                {t("EMPTY_FILTER_DESCRIPTION")}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {filteredTickets.map((ticket) => (
                <TicketCard
                  key={ticket.id}
                  ticket={ticket}
                  onViewDetails={() => setSelectedTicketId(ticket.id)}
                  onClosed={handleTicketClosed}
                />
              ))}
            </div>
          )}
        </div>
      )}

      <CreateTicketDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        orderOptions={orderOptions}
        onCreated={handleTicketCreated}
      />

      <TicketDetailsDialog
        ticket={selectedTicket}
        open={selectedTicket !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedTicketId(null)
        }}
        onUpdated={handleTicketUpdated}
      />
    </div>
  )
}