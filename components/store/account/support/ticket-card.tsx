/**
 * @file components/store/account/support/ticket-card.tsx
 * @role Client card displaying a support ticket summary, status badge, timestamps, and view/close actions.
 * @inputs ticket: SupportTicketRow, onViewDetails: () => void, onClosed: (ticketId: string) => void
 * @outputs Rendered JSX.
 */
"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CalendarIcon,
  EyeIcon,
  HeadphonesIcon,
  XCircleIcon,
} from "lucide-react"

 import { getActionErrorKey } from "@/lib/actions/error-keys"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { closeSupportTicketAction, SupportTicketRow, SupportTicketStatus } from "@/lib/actions/support_tickets"

interface TicketCardProps {
  ticket: SupportTicketRow
  onViewDetails: () => void
  onClosed: (ticketId: string) => void
}

export const TICKET_STATUS_STYLES: Record<SupportTicketStatus, string> = {
  open: "border-amber-600/30 bg-amber-500/10 text-amber-700 dark:text-amber-400",
  answered:
    "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  closed: "border-border bg-muted/60 text-muted-foreground",
}

export function TicketCard({
  ticket,
  onViewDetails,
  onClosed,
}: TicketCardProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("Support")
  const format = useFormatter()
  const router = useRouter()

  const [isClosing, setIsClosing] = React.useState(false)
  const [closeDialogOpen, setCloseDialogOpen] = React.useState(false)

  const canClose = ticket.status !== "closed"

  async function handleClose(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault()
    if (!canClose || isClosing) return

    setIsClosing(true)
    try {
      const result = await closeSupportTicketAction({ ticketId: ticket.id })
      if (!result.success) {
        setCloseDialogOpen(false)
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setCloseDialogOpen(false)
      onClosed(ticket.id)
      toast.success(t("CLOSE_SUCCESS"))
      router.refresh()
    } catch {
      setCloseDialogOpen(false)
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsClosing(false)
    }
  }

  return (
    <article
      className={cn(
        "flex min-w-0 flex-col overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-sm",
        ticket.status === "closed"
          ? "border-border/60 opacity-90"
          : ticket.status === "answered"
            ? "border-emerald-600/30"
            : "border-primary/30"
      )}
    >
      <div className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex min-w-0 items-start gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <HeadphonesIcon className="size-5" />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-sm font-semibold text-foreground">
                  {ticket.subject}
                </h2>
                <span
                  dir="ltr"
                  className="font-mono text-xs text-muted-foreground"
                >
                  #{ticket.ticket_number}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarIcon className="size-3.5" />
                  <span>
                    {format.dateTime(new Date(ticket.last_message_at), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <Badge
            variant="outline"
            className={cn(
              "h-7 shrink-0 rounded-full px-3 text-[11px] font-medium",
              TICKET_STATUS_STYLES[ticket.status]
            )}
          >
            {t(`STATUS_${ticket.status.toUpperCase()}`)}
          </Badge>
        </div>
      </div>

      {/* شريط الإجراءات السفلي */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-3 py-2.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onViewDetails}
          className="h-8 w-fit px-3 text-xs font-medium"
        >
          <EyeIcon className="size-3.5" />
          <span>{t("VIEW_THREAD_BUTTON")}</span>
        </Button>

        {canClose && (
          <AlertDialog
            open={closeDialogOpen}
            onOpenChange={(nextOpen) => {
              if (!isClosing) setCloseDialogOpen(nextOpen)
            }}
          >
            <AlertDialogTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isClosing}
                className="ms-auto h-8 w-fit px-3 text-xs font-medium text-destructive hover:bg-destructive/5 hover:text-destructive"
              >
                {isClosing ? (
                  <Spinner className="size-3.5" />
                ) : (
                  <XCircleIcon className="size-3.5" />
                )}
                <span>{t("CLOSE_TICKET_BUTTON")}</span>
              </Button>
            </AlertDialogTrigger>

            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>{t("CLOSE_CONFIRM_TITLE")}</AlertDialogTitle>
                <AlertDialogDescription className="text-xs">
                  {t("CLOSE_CONFIRM_DESCRIPTION", {
                    ticketNumber: ticket.ticket_number,
                  })}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel
                  disabled={isClosing}
                  className="h-9 px-4 text-xs font-medium"
                >
                  {t("CLOSE_KEEP_BUTTON")}
                </AlertDialogCancel>
                <AlertDialogAction
                  variant="destructive"
                  onClick={handleClose}
                  disabled={isClosing}
                  className="h-9 px-4 text-xs font-medium"
                >
                  {isClosing && <Spinner className="size-3.5" />}
                  <span>{t("CLOSE_CONFIRM_BUTTON")}</span>
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        )}
      </div>
    </article>
  )
}