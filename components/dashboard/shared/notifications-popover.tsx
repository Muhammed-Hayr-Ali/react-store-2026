"use client"

/**
 * @file components/dashboard/shared/notifications-popover.tsx
 * @description عرض الإشعارات داخل Popover على سطح المكتب وDialog على الجوال مع بث لحظي عبر Supabase Realtime وتحديث متفائل.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { formatDistanceToNow } from "date-fns"
import { ar as arabicLocale, enUS } from "date-fns/locale"
import {
  AlertTriangleIcon,
  BellIcon,
  CheckCheckIcon,
  InfoIcon,
  LifeBuoyIcon,
  MailPlusIcon,
  PackageIcon,
  ShoppingBagIcon,
  StarIcon,
  Trash2Icon,
  UserPlusIcon,
  XCircleIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { createClient } from "@/lib/database/supabase/client"
import {
  deleteReadNotifications,
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  NotificationType,
  type NotificationRow,
} from "@/lib/actions/notifications"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { cn } from "@/lib/utils"

interface NotificationsPopoverProps {
  userId: string
  children?: React.ReactElement
  className?: string
  initialItems?: NotificationRow[]
  initialUnreadCount?: number
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function useIsMobile(breakpoint = "(max-width: 639px)") {
  const [isMobile, setIsMobile] = React.useState(false)

  React.useEffect(() => {
    const mql = window.matchMedia(breakpoint)
    const onChange = () => setIsMobile(mql.matches)
    onChange()
    mql.addEventListener("change", onChange)
    return () => mql.removeEventListener("change", onChange)
  }, [breakpoint])

  return isMobile
}

function getNotificationIcon(type: string) {
  switch (type as NotificationType) {
    case "new_order":
      return <ShoppingBagIcon className="size-4 text-primary" />
    case "order_cancelled":
      return <XCircleIcon className="size-4 text-destructive" />
    case "low_stock":
      return <AlertTriangleIcon className="size-4 text-amber-500" />
    case "order_status":
      return <PackageIcon className="size-4 text-emerald-600" />
    case "support_ticket":
      return <LifeBuoyIcon className="size-4 text-sky-600" />
    case "new_review":
      return <StarIcon className="size-4 text-amber-500" />
    case "newsletter":
      return <MailPlusIcon className="size-4 text-emerald-600" />
    case "new_user":
      return <UserPlusIcon className="size-4 text-violet-600" />
    case "system":
    default:
      return <InfoIcon className="size-4 text-muted-foreground" />
  }
}

function toTranslationValues(
  metadata: NotificationRow["metadata"]
): Record<string, string | number | Date> {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return {}
  }

  const values: Record<string, string | number | Date> = {}
  for (const [key, value] of Object.entries(metadata)) {
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      value instanceof Date
    ) {
      values[key] = value
    } else if (value !== null && value !== undefined) {
      values[key] = String(value)
    }
  }
  return values
}

export function NotificationsPopover({
  userId,
  children,
  className,
  initialItems = [],
  initialUnreadCount = 0,
  open: controlledOpen,
  onOpenChange,
}: NotificationsPopoverProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations("Notifications")
  const translateError = useActionErrorTranslator()
  const isMobile = useIsMobile()

  const isRtl = ["ar", "fa", "ur", "he"].includes(
    locale.split("-")[0].toLowerCase()
  )
  const dir = isRtl ? "rtl" : "ltr"

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(false)
  const isOpen = controlledOpen ?? uncontrolledOpen

  const [items, setItems] = React.useState<NotificationRow[]>(initialItems)
  const [unreadCount, setUnreadCount] = React.useState(initialUnreadCount)
  const [isLoading, setIsLoading] = React.useState(false)
  const [hasFetchedOnce, setHasFetchedOnce] = React.useState(
    initialItems.length > 0
  )
  const [isMarkingAll, setIsMarkingAll] = React.useState(false)
  const [isDeletingRead, setIsDeletingRead] = React.useState(false)

  const tRef = React.useRef(t)
  React.useEffect(() => {
    tRef.current = t
  }, [t])

  const readCount = React.useMemo(
    () => items.filter((n) => n.is_read).length,
    [items]
  )

  const refreshNotifications = React.useCallback(async () => {
    setIsLoading(true)
    try {
      const result = await getNotifications({ limit: 20 })
      if (!result.success) {
        toast.error(translateError(result.error))
        return
      }
      setItems(result.data.items)
      setUnreadCount(result.data.unreadCount)
      setHasFetchedOnce(true)
    } finally {
      setIsLoading(false)
    }
  }, [translateError])

  const handleOpenChange = React.useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(nextOpen)
      }
      onOpenChange?.(nextOpen)

      if (nextOpen && !hasFetchedOnce && !isLoading) {
        void refreshNotifications()
      }
    },
    [
      controlledOpen,
      onOpenChange,
      hasFetchedOnce,
      isLoading,
      refreshNotifications,
    ]
  )

  React.useEffect(() => {
    if (!userId) return

    let cancelled = false
    const supabase = createClient()
    const channel = supabase.channel(`realtime:notifications:${userId}`)

    channel
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (cancelled) return
          const incoming = payload.new as NotificationRow
          setItems((prev) => {
            if (prev.some((n) => n.id === incoming.id)) return prev
            return [incoming, ...prev].slice(0, 20)
          })
          if (!incoming.is_read) {
            setUnreadCount((prev) => prev + 1)
          }

          const translator = tRef.current
          const titleText = translator.has(incoming.title_key as never)
            ? translator(
                incoming.title_key as never,
                toTranslationValues(incoming.metadata) as never
              )
            : incoming.title_key
          toast(titleText)
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (cancelled) return
          const updated = payload.new as NotificationRow
          setItems((prev) => {
            const next = prev.map((n) => (n.id === updated.id ? updated : n))
            queueMicrotask(() => {
              if (!cancelled) {
                setUnreadCount(next.filter((n) => !n.is_read).length)
              }
            })
            return next
          })
        }
      )
      .on(
        "postgres_changes",
        {
          event: "DELETE",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (cancelled) return
          const deleted = payload.old as { id?: string }
          if (!deleted?.id) return
          setItems((prev) => {
            const next = prev.filter((n) => n.id !== deleted.id)
            queueMicrotask(() => {
              if (!cancelled) {
                setUnreadCount(next.filter((n) => !n.is_read).length)
              }
            })
            return next
          })
        }
      )
      .subscribe((status, err) => {
        if (cancelled) return
        if (status === "CHANNEL_ERROR" && err) {
          // تجاهل أخطاء القناة اللحظية المؤقتة حتى لا تكسر الواجهة
        }
      })

    return () => {
      cancelled = true
      void supabase.removeChannel(channel)
    }
  }, [userId])

  const handleItemClick = async (notification: NotificationRow) => {
    const previousItems = items
    const previousUnread = unreadCount

    if (!notification.is_read) {
      setItems((prev) =>
        prev.map((n) =>
          n.id === notification.id ? { ...n, is_read: true } : n
        )
      )
      setUnreadCount((prev) => Math.max(0, prev - 1))

      const result = await markNotificationAsRead(notification.id)
      if (!result.success) {
        setItems(previousItems)
        setUnreadCount(previousUnread)
        toast.error(translateError(result.error))
        return
      }
    }

    handleOpenChange(false)
    if (notification.link) {
      router.push(notification.link)
    }
  }

  const handleMarkAllRead = async () => {
    if (unreadCount === 0 || isMarkingAll) return

    const previousItems = items
    const previousUnread = unreadCount

    setIsMarkingAll(true)
    setItems((prev) => prev.map((n) => ({ ...n, is_read: true })))
    setUnreadCount(0)

    try {
      const result = await markAllNotificationsAsRead()
      if (!result.success) {
        setItems(previousItems)
        setUnreadCount(previousUnread)
        toast.error(translateError(result.error))
      }
    } finally {
      setIsMarkingAll(false)
    }
  }

  const handleDeleteRead = async () => {
    if (readCount === 0 || isDeletingRead) return

    const previousItems = items
    const previousUnread = unreadCount

    setIsDeletingRead(true)
    setItems((prev) => prev.filter((n) => !n.is_read))

    try {
      const result = await deleteReadNotifications()
      if (!result.success) {
        setItems(previousItems)
        setUnreadCount(previousUnread)
        toast.error(translateError(result.error))
      }
    } finally {
      setIsDeletingRead(false)
    }
  }

  const bellLabel = unreadCount > 99 ? "99+" : unreadCount

  const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("TITLE")}
      className="relative size-8 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      <BellIcon className="size-4" />
      {unreadCount > 0 && (
        <span className="absolute -inset-e-0.5 -top-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full border-2 border-background bg-primary px-1 text-[9px] leading-none font-bold text-primary-foreground tabular-nums">
          {bellLabel}
        </span>
      )}
      <span className="sr-only">{t("TITLE")}</span>
    </Button>
  )

  const notificationsList = isLoading ? (
    <div className="space-y-2 p-3">
      {[0, 1, 2].map((i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg bg-muted" />
      ))}
    </div>
  ) : items.length === 0 ? (
    <div className="px-4 py-10 text-center text-xs text-muted-foreground">
      {t("EMPTY")}
    </div>
  ) : (
    <div className="divide-y divide-border/50">
      {items.map((item) => {
        const values = toTranslationValues(item.metadata) as never
        const title = t.has(item.title_key as never)
          ? t(item.title_key as never, values)
          : item.title_key
        const body = item.body_key
          ? t.has(item.body_key as never)
            ? t(item.body_key as never, values)
            : item.body_key
          : null

        return (
          <button
            key={item.id}
            type="button"
            onClick={() => void handleItemClick(item)}
            className={cn(
              "flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-start transition-colors hover:bg-muted/50",
              !item.is_read && "bg-primary/5"
            )}
          >
            <div className="mt-0.5 shrink-0">
              {getNotificationIcon(item.type)}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs leading-snug font-semibold">{title}</p>
                {!item.is_read && (
                  <span className="mt-1 size-2 shrink-0 rounded-full bg-primary" />
                )}
              </div>
              {body && (
                <p className="line-clamp-2 text-[11px] text-muted-foreground">
                  {body}
                </p>
              )}
              <p className="text-[10px] text-muted-foreground">
                {formatDistanceToNow(new Date(item.created_at), {
                  addSuffix: true,
                  locale: locale === "ar" ? arabicLocale : enUS,
                })}
              </p>
            </div>
          </button>
        )
      })}
    </div>
  )

  const headerActions = (
    <div className="flex shrink-0 items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("MARK_ALL_READ")}
        disabled={unreadCount === 0 || isMarkingAll}
        onClick={() => void handleMarkAllRead()}
        className="size-7 cursor-pointer"
      >
        <CheckCheckIcon className="size-3.5" />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={t("DELETE_READ")}
        disabled={readCount === 0 || isDeletingRead}
        onClick={() => void handleDeleteRead()}
        className="size-7 cursor-pointer text-destructive hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2Icon className="size-3.5" />
      </Button>
    </div>
  )

  if (isMobile) {
    return (
      <TooltipProvider delayDuration={250} disableHoverableContent>
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
          <DialogTrigger asChild>{triggerNode}</DialogTrigger>
          <DialogContent
            dir={dir}
            className={cn(
              "flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 text-start",
              className
            )}
          >
            <DialogHeader className="shrink-0 flex-row items-center justify-between gap-2 border-b border-border/60 px-4 py-3.5 pe-12 text-start">
              <div className="flex items-center gap-2">
                <DialogTitle className="text-base font-medium">
                  {t("TITLE")}
                </DialogTitle>
                {unreadCount > 0 && (
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </div>
              {headerActions}
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto">
              {notificationsList}
            </div>
          </DialogContent>
        </Dialog>
      </TooltipProvider>
    )
  }

  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Popover open={isOpen} onOpenChange={handleOpenChange}>
        {isOpen ? (
          <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>{triggerNode}</PopoverTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t("TITLE")}
            </TooltipContent>
          </Tooltip>
        )}

        <PopoverContent
          align="end"
          sideOffset={8}
          dir={dir}
          className={cn(
            "flex max-h-[min(28rem,calc(100dvh-5rem))] w-80 flex-col overflow-hidden p-0 sm:w-96",
            className
          )}
        >
          <div className="flex shrink-0 items-center justify-between border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold">{t("TITLE")}</h3>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary tabular-nums">
                  {unreadCount}
                </span>
              )}
            </div>
            {headerActions}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
            {notificationsList}
          </div>
        </PopoverContent>
      </Popover>
    </TooltipProvider>
  )
}