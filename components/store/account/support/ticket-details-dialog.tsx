"use client"

/**
 * @file components/store/account/support/ticket-details-dialog.tsx
 * @role Responsive ticket thread modal (Dialog on desktop, BottomSheet on mobile) with keyboard-aware viewport sizing, aligned status badge, message history, and reply composer.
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
import { Skeleton } from "@/components/ui/skeleton"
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

const MINUTE_MS = 60 * 1000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS
const WEEK_MS = 7 * DAY_MS

interface KeyboardViewportState {
  isOpen: boolean
  style?: React.CSSProperties
}

function useKeyboardViewport(enabled: boolean): KeyboardViewportState {
  const [state, setState] = React.useState<KeyboardViewportState>({
    isOpen: false,
  })

  React.useEffect(() => {
    if (!enabled || typeof window === "undefined") return

    const vv = window.visualViewport
    if (!vv) return

    const update = () => {
      const vvHeight = Math.round(vv.height)
      const vvOffsetTop = Math.round(vv.offsetTop)
      const bottomInset = Math.max(
        0,
        Math.round(window.innerHeight - (vvHeight + vvOffsetTop))
      )
      const keyboardOpen = bottomInset > 40

      if (!keyboardOpen) {
        setState({ isOpen: false })
        return
      }

      const usableHeight = Math.max(240, vvHeight - 12)
      setState({
        isOpen: true,
        style: {
          position: "fixed",
          top: `${vvOffsetTop + 8}px`,
          bottom: `${bottomInset + 4}px`,
          left: "0px",
          right: "0px",
          width: "100vw",
          maxWidth: "100vw",
          height: `${usableHeight}px`,
          maxHeight: `${usableHeight}px`,
          margin: "0px",
          transform: "none",
        },
      })
    }

    update()
    vv.addEventListener("resize", update)
    vv.addEventListener("scroll", update)
    window.addEventListener("orientationchange", update)

    return () => {
      vv.removeEventListener("resize", update)
      vv.removeEventListener("scroll", update)
      window.removeEventListener("orientationchange", update)
    }
  }, [enabled])

  return enabled ? state : { isOpen: false }
}

function ThreadSkeleton() {
  const items = [
    { isStaff: false, lines: ["w-44", "w-28"] },
    { isStaff: true, lines: ["w-52", "w-40", "w-24"] },
    { isStaff: false, lines: ["w-36"] },
  ]

  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {items.map((item, idx) => (
        <div
          key={idx}
          className={cn(
            "flex max-w-[88%] flex-col gap-2 rounded-2xl border px-4 py-3",
            item.isStaff
              ? "self-start border-border/70 bg-muted/40"
              : "self-end border-primary/20 bg-primary/10"
          )}
        >
          <div className="flex items-center justify-between gap-4">
            <Skeleton className="h-2.5 w-14 rounded-full" />
            <Skeleton className="h-2.5 w-16 rounded-full" />
          </div>
          <div className="space-y-1.5">
            {item.lines.map((widthClass, lineIdx) => (
              <Skeleton
                key={lineIdx}
                className={cn("h-3 rounded-full", widthClass)}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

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

  const bottomRef = React.useRef<HTMLDivElement | null>(null)
  const keyboard = useKeyboardViewport(open && Boolean(isMobile))

  const dir = locale === "ar" ? "rtl" : "ltr"
  const isClosed = ticket?.status === "closed"
  const ticketId = ticket?.id ?? null

  const isCurrentThreadLoaded =
    ticketId !== null && threadState?.ticketId === ticketId
  const messages = isCurrentThreadLoaded ? (threadState?.messages ?? []) : []
  const isLoading = open && ticketId !== null && !isCurrentThreadLoaded

  const formatMessageDate = React.useCallback(
    (isoDate: string) => {
      const date = new Date(isoDate)
      const diffMs = Math.max(0, Date.now() - date.getTime())

      if (diffMs < HOUR_MS) {
        const minutes = Math.max(1, Math.floor(diffMs / MINUTE_MS))
        return t("TIME_MINUTES_AGO", { count: minutes })
      }

      if (diffMs < DAY_MS) {
        const hours = Math.floor(diffMs / HOUR_MS)
        return t("TIME_HOURS_AGO", { count: hours })
      }

      if (diffMs < WEEK_MS) {
        const days = Math.floor(diffMs / DAY_MS)
        return t("TIME_DAYS_AGO", { count: days })
      }

      return format.dateTime(date, {
        dateStyle: "short",
        timeStyle: "short",
      })
    },
    [format, t]
  )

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

  React.useEffect(() => {
    if (!open || isLoading) return
    bottomRef.current?.scrollIntoView({ block: "end" })
  }, [open, isLoading, messages.length, keyboard.isOpen, keyboard.style?.height])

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

  const messagesSection = isLoading ? (
    <ThreadSkeleton />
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
            <span>{formatMessageDate(message.created_at)}</span>
          </div>
          <p className="whitespace-pre-wrap">{message.body}</p>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  )

  const bottomComposerOrNotice = isClosed ? (
    <div className="shrink-0 border-t border-border/60 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3">
      <div className="rounded-xl border border-border/70 bg-muted/30 px-4 py-3 text-center text-xs text-muted-foreground">
        {t("TICKET_CLOSED_NOTICE")}
      </div>
    </div>
  ) : (
    <form
      onSubmit={handleSendReply}
      className="shrink-0 border-t border-border/60 bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-3"
    >
      <div className="relative flex items-end rounded-3xl border border-transparent bg-input/50 transition-[color,box-shadow,background-color] focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/30">
        <Textarea
          value={replyBody}
          onChange={(e) => setReplyBody(e.target.value)}
          onFocus={() => {
            requestAnimationFrame(() => {
              bottomRef.current?.scrollIntoView({ block: "end" })
            })
          }}
          placeholder={t("REPLY_PLACEHOLDER")}
          disabled={isSending}
          rows={1}
          maxLength={2000}
          required
          aria-label={t("REPLY_PLACEHOLDER")}
          className="max-h-28 min-h-10 flex-1 resize-none border-0 bg-transparent py-2.5 ps-4 pe-12 text-xs leading-relaxed shadow-none focus-visible:ring-0"
        />
        <Button
          type="submit"
          size="icon"
          disabled={isSending || !replyBody.trim()}
          aria-label={t("SEND_REPLY_BUTTON")}
          title={t("SEND_REPLY_BUTTON")}
          className="me-1.5 mb-1.5 size-7 shrink-0 rounded-full shadow-xs"
        >
          {isSending ? (
            <Spinner className="size-3.5" />
          ) : (
            <SendIcon className="size-3.5 rtl:rotate-180" />
          )}
        </Button>
      </div>
    </form>
  )

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={onOpenChange}>
        <BottomSheetContent
          dir={dir}
          ariaLabel={title}
          style={keyboard.style}
          className={cn(
            "flex flex-col overflow-hidden",
            keyboard.isOpen
              ? "rounded-t-2xl !translate-none transition-none"
              : "h-[85dvh] max-h-[85dvh] transition-[height] duration-150 ease-out"
          )}
        >
          <BottomSheetHeader className="flex-row shrink-0 items-center justify-between gap-4 border-b border-border/60 pb-3 text-start">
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

          <BottomSheetBody className="flex min-h-0 flex-1 flex-col overflow-hidden p-0 shadow-none">
            <ScrollArea
              dir={dir}
              type="always"
              className={`min-h-0 flex-1 ${SCROLL_AREA}`}
            >
              <div className="px-4 pt-3 pb-5">{messagesSection}</div>
              <ScrollBar
                orientation="vertical"
                className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
              />
            </ScrollArea>
            {bottomComposerOrNotice}
          </BottomSheetBody>
        </BottomSheetContent>
      </BottomSheet>
    )
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        dir={dir}
        className="flex max-h-[90dvh] flex-col gap-0 overflow-hidden p-0 text-start sm:max-w-2xl"
      >
        <DialogHeader className="flex-row shrink-0 items-center justify-between gap-4 border-b border-border/60 py-2.5 ps-6 pe-14 text-start">
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="line-clamp-1 text-base font-medium">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs">{subtitle}</DialogDescription>
          </div>
          {statusBadge}
        </DialogHeader>

        <ScrollArea dir={dir} className={`min-h-0 flex-1 ${SCROLL_AREA}`}>
          <div className="px-6 py-5">{messagesSection}</div>
          <ScrollBar
            orientation="vertical"
            className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
          />
        </ScrollArea>

        {bottomComposerOrNotice}
      </DialogContent>
    </Dialog>
  )
}