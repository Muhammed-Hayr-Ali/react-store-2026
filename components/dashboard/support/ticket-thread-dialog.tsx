"use client"

/**
 * @file components/dashboard/support/ticket-thread-dialog.tsx
 * @role Admin ticket thread dialog with aligned header status badge, scrollable message history, staff reply composer, and status actions.
 */

import * as React from "react"
import { useFormatter, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  CheckCircle2Icon,
  LoaderCircleIcon,
  SendIcon,
  XCircleIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import {
  getAdminSupportTicketThreadAction,
  replyAdminSupportTicketAction,
  type AdminSupportTicketRow,
} from "@/lib/actions/support_tickets/admin"
import type { SupportMessageRow } from "@/lib/actions/support_tickets"
import { SCROLL_AREA } from "@/lib/config/app_config"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { cn } from "@/lib/utils"

interface TicketThreadDialogProps {
  ticket: AdminSupportTicketRow | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpdated: (ticket: AdminSupportTicketRow) => void
  onRequestCloseToggle: (ticket: AdminSupportTicketRow) => void
}

const STATUS_STYLES: Record<AdminSupportTicketRow["status"], string> = {
  open: "border-amber-500/30 text-amber-600 dark:text-amber-400",
  answered: "border-emerald-500/30 text-emerald-600 dark:text-emerald-400",
  closed: "border-border text-muted-foreground",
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

      const usableHeight = Math.max(240, vvHeight - 16)
      setState({
        isOpen: true,
        style: {
          position: "fixed",
          top: `${Math.max(8, vvOffsetTop + 8)}px`,
          bottom: `${bottomInset + 8}px`,
          left: "16px",
          right: "16px",
          width: "calc(100vw - 2rem)",
          maxWidth: "calc(100vw - 2rem)",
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
              ? "self-end border-primary/20 bg-primary/10"
              : "self-start border-border/70 bg-muted/40"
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

export function TicketThreadDialog({
  ticket,
  open,
  onOpenChange,
  onUpdated,
  onRequestCloseToggle,
}: TicketThreadDialogProps) {
  const t = useTranslations("SupportManagement")
  const format = useFormatter()
  const translateActionError = useActionErrorTranslator()

  const [threadState, setThreadState] = React.useState<{
    ticketId: string
    messages: SupportMessageRow[]
  } | null>(null)
  const [reply, setReply] = React.useState("")
  const [isPending, startTransition] = React.useTransition()
  const [isMobileViewport, setIsMobileViewport] = React.useState(false)

  const bottomRef = React.useRef<HTMLDivElement | null>(null)

  React.useEffect(() => {
    if (typeof window === "undefined") return
    const mq = window.matchMedia("(max-width: 639px)")
    const sync = () => setIsMobileViewport(mq.matches)
    sync()
    mq.addEventListener("change", sync)
    return () => mq.removeEventListener("change", sync)
  }, [])

  const keyboard = useKeyboardViewport(open && isMobileViewport)

  const ticketId = ticket?.id ?? null
  const isLoaded = ticketId !== null && threadState?.ticketId === ticketId
  const messages = isLoaded ? (threadState?.messages ?? []) : []
  const isLoading = open && ticketId !== null && !isLoaded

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
    if (!open || !ticketId || isLoaded) return
    let active = true

    getAdminSupportTicketThreadAction(ticketId)
      .then((res) => {
        if (!active) return
        if (!res.success) {
          toast.error(
            res.error ? translateActionError(res.error) : t("THREAD_ERROR")
          )
          onOpenChange(false)
          return
        }
        setThreadState({ ticketId, messages: res.data.messages })
      })
      .catch(() => {
        if (active) {
          toast.error(t("THREAD_ERROR"))
          onOpenChange(false)
        }
      })

    return () => {
      active = false
    }
  }, [open, ticketId, isLoaded, onOpenChange, translateActionError, t])

  React.useEffect(() => {
    if (!open || isLoading) return
    bottomRef.current?.scrollIntoView({ block: "end" })
  }, [open, isLoading, messages.length, keyboard.isOpen, keyboard.style?.height])

  if (!ticket) return null

  const handleSendReply = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!reply.trim() || isPending) return

    const body = reply.trim()
    startTransition(async () => {
      try {
        const res = await replyAdminSupportTicketAction({
          ticketId: ticket.id,
          body,
        })
        if (!res.success) {
          toast.error(
            res.error ? translateActionError(res.error) : t("REPLY_ERROR")
          )
          return
        }

        setThreadState((prev) => ({
          ticketId: ticket.id,
          messages:
            prev?.ticketId === ticket.id
              ? [...prev.messages, res.data]
              : [res.data],
        }))
        setReply("")
        onUpdated({
          ...ticket,
          status: "answered",
          last_message_at: res.data.created_at,
        })
        toast.success(t("REPLY_SUCCESS"))
      } catch {
        toast.error(t("REPLY_ERROR"))
      }
    })
  }

  const title = `#${ticket.ticket_number} — ${ticket.subject}`
  const subtitle = [
    ticket.customer_name || ticket.customer_email || ticket.user_id,
    ticket.order_number ? `#${ticket.order_number}` : null,
  ]
    .filter(Boolean)
    .join(" • ")

  const statusBadge = (
    <Badge
      variant="outline"
      className={cn(
        "h-6 shrink-0 rounded-full px-2.5 text-[11px] font-medium",
        STATUS_STYLES[ticket.status]
      )}
    >
      {t(`STATUS_${ticket.status.toUpperCase()}`)}
    </Badge>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!isPending) onOpenChange(nextOpen)
      }}
    >
      <DialogContent
        style={keyboard.style}
        className={cn(
          "flex w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 text-start sm:h-auto sm:max-h-[88dvh] sm:w-full sm:max-w-2xl",
          keyboard.isOpen
            ? "!translate-none transition-none"
            : "h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] transition-[height] duration-150 ease-out"
        )}
      >
        <DialogHeader className="shrink-0 flex-row items-center justify-between gap-4 border-b border-border/60 py-2.5 ps-4 pe-14 text-start sm:ps-6 sm:pe-14">
          <div className="min-w-0 flex-1 space-y-1">
            <DialogTitle className="line-clamp-1 text-base font-medium">
              {title}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {subtitle}
            </DialogDescription>
          </div>
          {statusBadge}
        </DialogHeader>

        <ScrollArea
          className={`min-h-0 flex-1 *:data-radix-scroll-area-viewport:max-h-none *:data-[slot=scroll-area-viewport]:max-h-none sm:*:data-radix-scroll-area-viewport:max-h-[calc(88dvh-14.5rem)] sm:*:data-[slot=scroll-area-viewport]:max-h-[calc(88dvh-14.5rem)] ${SCROLL_AREA}`}
        >
          <div className="flex flex-col gap-3 px-4 py-4 sm:px-6 sm:py-5">
            {isLoading ? (
              <ThreadSkeleton />
            ) : (
              messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "flex max-w-[88%] flex-col gap-1 rounded-2xl border px-4 py-3 text-xs leading-relaxed",
                    msg.is_staff
                      ? "self-end border-primary/20 bg-primary/10 text-foreground"
                      : "self-start border-border/70 bg-muted/40 text-foreground"
                  )}
                >
                  <div className="flex items-center justify-between gap-4 text-[10px] font-medium text-muted-foreground">
                    <span>
                      {msg.is_staff ? t("SENDER_STAFF") : t("SENDER_CUSTOMER")}
                    </span>
                    <span>{formatMessageDate(msg.created_at)}</span>
                  </div>
                  <p className="whitespace-pre-wrap">{msg.body}</p>
                </div>
              ))
            )}
            <div ref={bottomRef} />
          </div>
          <ScrollBar
            orientation="vertical"
            className={`my-3 w-1.5 p-0 ${slimPrimaryThumbClassName}`}
          />
        </ScrollArea>

        <form
          onSubmit={handleSendReply}
          className="shrink-0 space-y-2.5 border-t border-border/60 px-4 pt-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-4"
        >
          <Textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            onFocus={() => {
              requestAnimationFrame(() => {
                bottomRef.current?.scrollIntoView({ block: "end" })
              })
            }}
            placeholder={t("REPLY_PLACEHOLDER")}
            disabled={isPending || ticket.status === "closed"}
            rows={keyboard.isOpen ? 2 : 3}
            maxLength={2000}
            className="resize-none text-xs leading-relaxed"
          />

          <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isPending}
              onClick={() => onRequestCloseToggle(ticket)}
              className="h-9 w-full gap-1.5 text-xs sm:w-auto"
            >
              {ticket.status === "closed" ? (
                <>
                  <CheckCircle2Icon className="size-3.5" />
                  {t("REOPEN_CONFIRM")}
                </>
              ) : (
                <>
                  <XCircleIcon className="size-3.5 text-destructive" />
                  {t("CLOSE_CONFIRM")}
                </>
              )}
            </Button>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => onOpenChange(false)}
                className="h-9 flex-1 text-xs sm:flex-initial"
              >
                {t("CLOSE_BUTTON")}
              </Button>
              <Button
                type="submit"
                size="sm"
                disabled={
                  isPending || ticket.status === "closed" || !reply.trim()
                }
                className="h-9 flex-1 gap-1.5 text-xs sm:flex-initial"
              >
                {isPending ? (
                  <LoaderCircleIcon className="size-3.5 animate-spin" />
                ) : (
                  <SendIcon className="size-3.5" />
                )}
                {t("SEND_REPLY")}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}