"use client"

/**
 * @file components/store/account/support/ticket-details-dialog.tsx
 * @role Responsive ticket thread modal (Dialog on desktop, BottomSheet on mobile) with aligned status badge in the header, message history, and reply composer.
 * @inputs ticket: SupportTicketRow | null, open: boolean, onOpenChange: (open: boolean) => void, onUpdated: (ticket: SupportTicketRow) => void
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import { SendIcon } from "lucide-react"

import {
  getSupportTicketThreadAction,
  replySupportTicketAction,
  type SupportMessageRow,
  type SupportTicketRow,
} from "@/lib/actions/support_tickets"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { useIsMobile } from "@/hooks/use-mobile"
import { SCROLL_AREA } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Spinner } from "@/components/ui/spinner"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetHeader,
  BottomSheetTitle,
} from "@/components/shared/bottom-sheet"
import { TICKET_STATUS_STYLES } from "./ticket-card"

interface TicketDetailsDialogProps {
  ticket: SupportTicketRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (ticket: SupportTicketRow) => void
}

const slimPrimaryThumbClassName =
  "[&_[data-slot=scroll-area-thumb]]:bg-primary [&_[data-radix-scroll-area-thumb]]:bg-primary"

export function TicketDetailsDialog({
  ticket,
  open,
  onOpenChange,
  onUpdated,
}: TicketDetailsDialogProps) {
  const t = useTranslations("Support")
  const tErrors = useTranslations("ActionErrors")
  const locale = useLocale()
  const format = useFormatter()
  const isMobile = useIsMobile()

  const [threadState, setThreadState] = React.useState<{
    ticketId: string
    messages: SupportMessageRow[]
  } | null>(null)
  const [replyBody, setReplyBody] = React.useState("")
  const [isSending, setIsSending] = React.useState(false)

  const dir = locale === "ar" ? "rtl" : "ltr"
  const isClosed = ticket?.status === "closed"
  const ticketId = ticket?.id ?? null

  const isCurrentThreadLoaded =
    ticketId !== null && threadState?.ticketId === ticketId
  const messages = isCurrentThreadLoaded ? (threadState?.messages ?? []) : []
  const isLoading = open && ticketId !== null && !isCurrentThreadLoaded

  React.useEffect(() => {
    if (!open || !ticketId || isCurrentThreadLoaded) return

    let active = true

    getSupportTicketThreadAction(ticketId)
      .then((res) => {
        if (!active) return
        if (!res.success) {
          toast.error(tErrors(getActionErrorKey(res.error)))
          onOpenChange(false)
          return
        }
        setThreadState({ ticketId, messages: res.data.messages })
      })
      .catch(() => {
        if (active) {
          toast.error(tErrors("UNEXPECTED_ERROR"))
          onOpenChange(false)
        }
      })

    return () => {
      active = false
    }
  }, [open, ticketId, isCurrentThreadLoaded, onOpenChange, tErrors])

  if (!ticket) return null

  async function handleSendReply(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!ticket || isClosed || isSending || !replyBody.trim()) return

    setIsSending(true)
    try {
      const result = await replySupportTicketAction({
        ticketId: ticket.id,
        body: replyBody,
      })

      if (!result.success) {
        toast.error(tErrors(getActionErrorKey(result.error)))
        return
      }

      setThreadState((prev) => ({
        ticketId: ticket.id,
        messages:
          prev?.ticketId === ticket.id
            ? [...prev.messages, result.data]
            : [result.data],
      }))
      setReplyBody("")
      onUpdated({
        ...ticket,
        status: "open",
        last_message_at: result.data.created_at,
      })
    } catch {
      toast.error(tErrors("UNEXPECTED_ERROR"))
    } finally {
      setIsSending(false)
    }
  }

  const title = `#${ticket.ticket_number} — ${ticket.subject}`
  const subtitle = format.dateTime(new Date(ticket.created_at), {
    dateStyle: "long",
    timeStyle: "short",
  })

 const statusBadge = (
    <Badge
      variant="outline"
      className={cn(
        "h-6 shrink-0 rounded-full px-2.5 text-[11px] font-medium",
        TICKET_STATUS_STYLES[ticket.status]
      )}
    >
      {t(`STATUS_${ticket.status.toUpperCase()}`)}
    </Badge>
  )

  const threadContent = (
    <div className="flex flex-col gap-5">
      {/* المحادثة */}
      {isLoading ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner className="size-6 text-primary" />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "flex max-w-[88%] flex-col gap-1 rounded-2xl border px-4 py-3 text-xs leading-relaxed",
                message.is_staff
                  ? "self-start border-border/70 bg-muted/40 text-foreground"
                  : "self-end border-primary/20 bg-primary/10 text-foreground"
              )}
            >
              <div className="flex items-center justify-between gap-4 text-[10px] font-medium text-muted-foreground">
                <span>
                  {message.is_staff
                    ? t("SENDER_SUPPORT")
                    : t("SENDER_CUSTOMER")}
                </span>
                <span>
                  {format.dateTime(new Date(message.created_at), {
                    dateStyle: "short",
                    timeStyle: "short",
                  })}
                </span>
              </div>
              <p className="whitespace-pre-wrap">{message.body}</p>
            </div>
          ))}
        </div>
      )}

      {/* صندوق الرد */}
      {isClosed ? (
        <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-center text-xs text-muted-foreground">
          {t("TICKET_CLOSED_NOTICE")}
        </div>
      ) : (
        <form onSubmit={handleSendReply} className="space-y-2.5 pt-2">
          <Textarea
            value={replyBody}
            onChange={(e) => setReplyBody(e.target.value)}
            placeholder={t("REPLY_PLACEHOLDER")}
            disabled={isSending}
            rows={3}
            maxLength={2000}
            required
            className="resize-none text-xs leading-relaxed"
          />
          <div className="flex justify-end">
            <Button
              type="submit"
              size="sm"
              disabled={isSending || !replyBody.trim()}
              className="h-9 px-4 text-xs font-medium shadow-xs"
            >
              {isSending ? (
                <Spinner className="size-3.5" />
              ) : (
                <SendIcon className="size-3.5" />
              )}
              <span>{t("SEND_REPLY_BUTTON")}</span>
            </Button>
          </div>
        </form>
      )}
    </div>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent dir={dir} ariaLabel={title}>
          <BottomSheetHeader className="flex-row items-center justify-between gap-4 border-b border-border/60 pb-3 text-start">
            <div className="min-w-0 flex-1 space-y-1">
              <BottomSheetTitle className="line-clamp-1 text-base font-medium">
                {title}
              </BottomSheetTitle>
              <BottomSheetDescription className="text-xs">
                {subtitle}
              </BottomSheetDescription>
            </div>
            {statusBadge}
          </BottomSheetHeader>

          <BottomSheetBody className="p-0 shadow-none">
            <ScrollArea
              dir={dir}
              type="always"
              className={`h-[74dvh] max-h-[calc(90dvh-6.5rem)] ${SCROLL_AREA}`}
            >
              <div className="px-4 pt-3 pb-5">{threadContent}</div>
              <ScrollBar
                orientation="vertical"
                className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
              />
            </ScrollArea>
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="gap-0 overflow-hidden p-0 text-start sm:max-w-2xl"
      >
        <DialogHeader className="flex-row items-center justify-between gap-4 border-b border-border/60 py-2.5 ps-6 pe-14 text-start">
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="line-clamp-1 text-base font-medium">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs">{subtitle}</DialogDescription>
          </div>
          {statusBadge}
        </DialogHeader>

        <ScrollArea
          dir={dir}
          className={`*:data-radix-scroll-area-viewport:max-h-[calc(90dvh-6rem)] *:data-[slot=scroll-area-viewport]:max-h-[calc(90dvh-6rem)] ${SCROLL_AREA}`}
        >
          <div className="px-6 py-5">{threadContent}</div>
          <ScrollBar
            orientation="vertical"
            className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
          />
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}