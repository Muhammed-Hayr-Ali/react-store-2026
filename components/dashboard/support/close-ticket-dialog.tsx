"use client"

/**
 * @file components/dashboard/support/close-ticket-dialog.tsx
 * @role Confirms closing or reopening a support ticket from the admin dashboard.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"
import { LoaderCircleIcon } from "lucide-react"

import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  setAdminSupportTicketStatusAction,
  type AdminSupportTicketRow,
} from "@/lib/actions/support_tickets/admin"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

interface CloseTicketDialogProps {
  ticket: AdminSupportTicketRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (ticket: AdminSupportTicketRow) => void
}

export function CloseTicketDialog({
  ticket,
  open,
  onOpenChange,
  onUpdated,
}: CloseTicketDialogProps) {
  const t = useTranslations("SupportManagement")
  const translateActionError = useActionErrorTranslator()
  const [isPending, startTransition] = React.useTransition()

  const isReopening = ticket?.status === "closed"
  const nextStatus = isReopening ? "open" : "closed"

  const handleConfirm = () => {
    if (!ticket || isPending) return

    startTransition(async () => {
      try {
        const result = await setAdminSupportTicketStatusAction({
          ticketId: ticket.id,
          status: nextStatus,
        })
        if (!result.success) {
          toast.error(
            result.error ? translateActionError(result.error) : t("UPDATE_ERROR")
          )
          return
        }

        onUpdated({ ...ticket, status: nextStatus })
        onOpenChange(false)
        toast.success(
          isReopening ? t("REOPEN_SUCCESS") : t("CLOSE_SUCCESS")
        )
      } catch {
        toast.error(t("UPDATE_ERROR"))
      }
    })
  }

  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen || !isPending) onOpenChange(nextOpen)
      }}
    >
      {ticket && (
        <AlertDialogContent
          onEscapeKeyDown={(event) => {
            if (isPending) event.preventDefault()
          }}
        >
          <AlertDialogHeader className="text-start">
            <AlertDialogTitle className="text-base font-bold tracking-tight text-foreground sm:text-lg">
              {isReopening
                ? t("REOPEN_DIALOG_TITLE")
                : t("CLOSE_DIALOG_TITLE")}
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              {isReopening
                ? t("REOPEN_DIALOG_DESCRIPTION", {
                    ticketNumber: ticket.ticket_number,
                  })
                : t("CLOSE_DIALOG_DESCRIPTION", {
                    ticketNumber: ticket.ticket_number,
                  })}
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending} className="h-9 text-xs">
              {t("CANCEL_BUTTON")}
            </AlertDialogCancel>
            <Button
              type="button"
              variant={isReopening ? "default" : "destructive"}
              onClick={handleConfirm}
              disabled={isPending}
              className="h-9 gap-1.5 text-xs"
            >
              {isPending && (
                <LoaderCircleIcon className="size-3.5 animate-spin" />
              )}
              {isReopening ? t("REOPEN_CONFIRM") : t("CLOSE_CONFIRM")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      )}
    </AlertDialog>
  )
}