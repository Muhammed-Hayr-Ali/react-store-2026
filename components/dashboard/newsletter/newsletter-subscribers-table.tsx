
"use client"

/**
 * @file components/dashboard/newsletter-subscribers/newsletter-subscribers-table.tsx
 * @role Client management table for newsletter subscribers in the admin dashboard.
 */

import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"
import { useLocale, useTranslations } from "next-intl"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Columns3Icon,
  FilterIcon,
  MailIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  UserCheckIcon,
  UserXIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { useIsMobile } from "@/hooks/use-mobile"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import {
  deleteNewsletterSubscriber,
  updateNewsletterSubscriber,
  type NewsletterStatus,
  type NewsletterSubscriber,
} from "@/lib/actions/newsletter"
import { cn } from "@/lib/utils"
import { DeleteSubscriberDialog } from "./delete-subscriber-dialog"
import { SendNewsletterDialog } from "./send-newsletter-dialog"

const NEWSLETTER_EMAIL_BATCH_LIMIT = 50

type StatusFilter = "all" | NewsletterStatus
const HIDEABLE_COLUMNS = ["joined", "reason"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

const SUBSCRIBER_ICON_STYLES: Record<NewsletterStatus, string> = {
  active: "bg-emerald-600",
  unsubscribed: "bg-slate-500",
}

function normalizeSubscriberStatus(status: string | null): NewsletterStatus {
  return status === "active" ? "active" : "unsubscribed"
}

function formatEmailHandle(email: string): string {
  const localPart = email.split("@")[0] ?? email
  return `@${localPart}`
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<NewsletterSubscriber, unknown>
  label: string
}) {
  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className="inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground"
    >
      <span>{label}</span>
      {sorted === "asc" ? (
        <ArrowUpIcon className="size-3 text-foreground" />
      ) : sorted === "desc" ? (
        <ArrowDownIcon className="size-3 text-foreground" />
      ) : (
        <ArrowUpDownIcon className="size-3 opacity-60" />
      )}
    </button>
  )
}

interface NewsletterSubscribersTableProps {
  initialSubscribers: NewsletterSubscriber[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function NewsletterSubscribersTable({
  initialSubscribers,
  initialIsMobile = false,
  header,
}: NewsletterSubscribersTableProps) {
  const t = useTranslations("NewsletterSubscribersManagement")
  const translateActionError = useActionErrorTranslator()
  const displayLocale = useLocale()
  const isMobile = useIsMobile()

  const [subscribers, setSubscribers] =
    React.useState<NewsletterSubscriber[]>(initialSubscribers)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<StatusFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initial: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((column) => {
        initial[column] = !initialIsMobile
      })
      return initial
    })
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: initialIsMobile ? 20 : 10,
  })
  const [selectedIds, setSelectedIds] = React.useState<string[]>([])
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [recipientIds, setRecipientIds] = React.useState<string[]>([])
  const [isUpdating, startUpdating] = React.useTransition()
  const [isDeleting, startDeleting] = React.useTransition()

  const tableScrollRef = React.useRef<HTMLDivElement | null>(null)
  const pendingScrollRef = React.useRef<SavedScrollPosition | null>(null)

  const captureScrollPosition = React.useCallback(() => {
    const container = tableScrollRef.current
    pendingScrollRef.current = {
      windowY: window.scrollY,
      containerLeft: container?.scrollLeft ?? 0,
      containerTop: container?.scrollTop ?? 0,
    }
  }, [])

  React.useLayoutEffect(() => {
    const saved = pendingScrollRef.current
    if (!saved) return
    pendingScrollRef.current = null

    const restore = () => {
      const container = tableScrollRef.current
      if (container) {
        container.scrollLeft = saved.containerLeft
        container.scrollTop = saved.containerTop
      }
      window.scrollTo({
        top: saved.windowY,
        behavior: "instant" as ScrollBehavior,
      })
    }

    restore()
    const rafId = window.requestAnimationFrame(restore)
    return () => window.cancelAnimationFrame(rafId)
  }, [subscribers])

  React.useEffect(() => {
    setColumnVisibility((current) => {
      const next: VisibilityState = { ...current }
      HIDEABLE_COLUMNS.forEach((column) => {
        next[column] = !isMobile
      })
      return next
    })
    setPagination((current) => ({
      ...current,
      pageSize: isMobile ? 20 : 10,
      pageIndex: 0,
    }))
  }, [isMobile])

  const counts = React.useMemo(() => {
    let active = 0
    let unsubscribed = 0
    for (const subscriber of subscribers) {
      if (subscriber.status === "active") active += 1
      else unsubscribed += 1
    }
    return { all: subscribers.length, active, unsubscribed }
  }, [subscribers])

  const filteredSubscribers = React.useMemo(() => {
    const q = search.trim().toLocaleLowerCase()
    return subscribers.filter((subscriber) => {
      if (filter !== "all" && subscriber.status !== filter) return false
      if (!q) return true
      return (
        subscriber.email.toLocaleLowerCase().includes(q) ||
        (subscriber.unsubscribe_reason || "").toLocaleLowerCase().includes(q)
      )
    })
  }, [subscribers, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const openComposer = React.useCallback((ids: string[]) => {
    setRecipientIds(ids)
    setComposeOpen(true)
  }, [])

  const toggleSubscriberSelection = React.useCallback(
    (id: string, checked: boolean) => {
      if (
        checked &&
        !selectedIds.includes(id) &&
        selectedIds.length >= NEWSLETTER_EMAIL_BATCH_LIMIT
      ) {
        toast.error(
          t("BATCH_LIMIT_REACHED", { limit: NEWSLETTER_EMAIL_BATCH_LIMIT })
        )
        return
      }

      setSelectedIds((current) => {
        if (checked) {
          if (current.includes(id)) return current
          return [...current, id]
        }
        return current.filter((selectedId) => selectedId !== id)
      })
    },
    [selectedIds, t]
  )

  const handleStatusChange = React.useCallback(
    (subscriber: NewsletterSubscriber) => {
      const nextStatus =
        subscriber.status === "active" ? "unsubscribed" : "active"
      startUpdating(async () => {
        try {
          const result = await updateNewsletterSubscriber({
            id: subscriber.id,
            status: nextStatus,
            unsubscribeReason:
              nextStatus === "active" ? null : subscriber.unsubscribe_reason,
          })
          if (!result.success) {
            toast.error(translateActionError(result.error))
            return
          }

          captureScrollPosition()
          setSubscribers((current) =>
            current.map((item) =>
              item.id === subscriber.id
                ? {
                    ...item,
                    status: nextStatus,
                    unsubscribe_reason:
                      nextStatus === "active" ? null : item.unsubscribe_reason,
                  }
                : item
            )
          )
          if (nextStatus !== "active") {
            setSelectedIds((current) =>
              current.filter((id) => id !== subscriber.id)
            )
          }
          toast.success(
            nextStatus === "active"
              ? t("REACTIVATED_TOAST")
              : t("UNSUBSCRIBED_TOAST")
          )
        } catch {
          toast.error(t("UNEXPECTED_ERROR"))
        }
      })
    },
    [captureScrollPosition, t, translateActionError]
  )

  const columns = React.useMemo<ColumnDef<NewsletterSubscriber>[]>(
    () => [
      {
        id: "select",
        enableSorting: false,
        enableHiding: false,
        header: ({ table }) => {
          const activeRows = table
            .getRowModel()
            .rows.map((r) => r.original)
            .filter((subscriber) => subscriber.status === "active")
          const selectedOnPage = activeRows.filter((subscriber) =>
            selectedIds.includes(subscriber.id)
          ).length

          return (
            <Checkbox
              aria-label={t("SELECT_PAGE")}
              checked={
                activeRows.length > 0 && selectedOnPage === activeRows.length
              }
              onCheckedChange={(checked) => {
                const pageIds = activeRows.map((subscriber) => subscriber.id)
                const missingIds = pageIds.filter(
                  (id) => !selectedIds.includes(id)
                )
                const availableSlots =
                  NEWSLETTER_EMAIL_BATCH_LIMIT - selectedIds.length
                if (checked === true && missingIds.length > availableSlots) {
                  toast.error(
                    t("BATCH_LIMIT_REACHED", {
                      limit: NEWSLETTER_EMAIL_BATCH_LIMIT,
                    })
                  )
                }

                setSelectedIds((current) => {
                  if (checked !== true) {
                    return current.filter((id) => !pageIds.includes(id))
                  }
                  return [
                    ...current,
                    ...missingIds.slice(0, Math.max(availableSlots, 0)),
                  ]
                })
              }}
            />
          )
        },
        cell: ({ row }) => {
          const subscriber = row.original
          const isActive = subscriber.status === "active"
          const isSelected = selectedIds.includes(subscriber.id)
          const atLimit =
            selectedIds.length >= NEWSLETTER_EMAIL_BATCH_LIMIT && !isSelected

          return (
            <div onClick={(event) => event.stopPropagation()}>
              <Checkbox
                aria-label={t("SELECT_SUBSCRIBER", {
                  email: subscriber.email,
                })}
                checked={isSelected}
                disabled={!isActive || atLimit}
                onCheckedChange={(checked) =>
                  toggleSubscriberSelection(subscriber.id, checked === true)
                }
              />
            </div>
          )
        },
      },
      {
        id: "email",
        accessorFn: (subscriber) => subscriber.email,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_EMAIL")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const subscriber = row.original
          const status = normalizeSubscriberStatus(subscriber.status)
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full",
                  SUBSCRIBER_ICON_STYLES[status]
                )}
              >
                <MailIcon className="size-4 text-white" />
              </div>
              <span
                dir="ltr"
                title={subscriber.email}
                className="truncate text-sm font-medium text-foreground"
              >
                {formatEmailHandle(subscriber.email)}
              </span>
            </div>
          )
        },
      },
      {
        id: "status",
        accessorFn: (subscriber) => normalizeSubscriberStatus(subscriber.status),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const isActive = row.original.status === "active"
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                isActive
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                  : "bg-muted/70 text-muted-foreground"
              )}
            >
              {isActive ? (
                <UserCheckIcon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <UserXIcon className="size-3.5 text-muted-foreground" />
              )}
              <span>
                {isActive ? t("STATUS_ACTIVE") : t("STATUS_UNSUBSCRIBED")}
              </span>
            </Badge>
          )
        },
      },
      {
        id: "joined",
        accessorFn: (subscriber) => new Date(subscriber.created_at).getTime(),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_JOINED")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {new Date(row.original.created_at).toLocaleDateString(displayLocale)}
          </span>
        ),
      },
      {
        id: "reason",
        accessorFn: (subscriber) => subscriber.unsubscribe_reason || "",
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_REASON")} />
        ),
        cell: ({ row }) => (
          <span className="block max-w-52 truncate text-xs text-muted-foreground">
            {row.original.unsubscribe_reason || "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const subscriber = row.original
          const isActive = subscriber.status === "active"
          return (
            <div
              className="flex justify-end"
              onClick={(event) => event.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
                    aria-label={t("ACTIONS_LABEL")}
                  >
                    <MoreHorizontalIcon className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-44 rounded-2xl text-xs"
                >
                  {isActive && (
                    <DropdownMenuItem
                      onClick={() => openComposer([subscriber.id])}
                      className="cursor-pointer rounded-xl"
                    >
                      <MailIcon className="me-2 size-3.5" />
                      {t("SEND_INDIVIDUAL")}
                    </DropdownMenuItem>
                  )}

                  <DropdownMenuItem
                    disabled={isUpdating}
                    onClick={() => handleStatusChange(subscriber)}
                    className="cursor-pointer rounded-xl"
                  >
                    {isActive ? (
                      <UserXIcon className="me-2 size-3.5 text-muted-foreground" />
                    ) : (
                      <UserCheckIcon className="me-2 size-3.5 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {isActive
                      ? t("UNSUBSCRIBE_ACTION")
                      : t("REACTIVATE_ACTION")}
                  </DropdownMenuItem>

                  <DeleteSubscriberDialog
                    subscriber={subscriber}
                    isDeleting={isDeleting}
                    onDelete={(deletedId) => {
                      startDeleting(async () => {
                        try {
                          const result = await deleteNewsletterSubscriber({
                            id: deletedId,
                          })
                          if (!result.success) {
                            toast.error(translateActionError(result.error))
                            return
                          }
                          captureScrollPosition()
                          setSubscribers((current) =>
                            current.filter((item) => item.id !== deletedId)
                          )
                          setSelectedIds((current) =>
                            current.filter((id) => id !== deletedId)
                          )
                          toast.success(t("DELETE_SUCCESS_TOAST"))
                        } catch {
                          toast.error(t("UNEXPECTED_ERROR"))
                        }
                      })
                    }}
                    trigger={
                      <DropdownMenuItem
                        onSelect={(event) => event.preventDefault()}
                        className="cursor-pointer rounded-xl text-destructive focus:bg-destructive/10 focus:text-destructive"
                      >
                        <Trash2Icon className="me-2 size-3.5" />
                        {t("DELETE_ACTION")}
                      </DropdownMenuItem>
                    }
                  />
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [
      captureScrollPosition,
      displayLocale,
      handleStatusChange,
      isDeleting,
      isUpdating,
      openComposer,
      selectedIds,
      t,
      toggleSubscriberSelection,
      translateActionError,
    ]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredSubscribers,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (subscriber) => subscriber.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const pageCount = table.getPageCount()
  React.useEffect(() => {
    if (pageCount > 0 && pagination.pageIndex >= pageCount) {
      setPagination((current) => ({ ...current, pageIndex: pageCount - 1 }))
    }
  }, [pageCount, pagination.pageIndex])

  const columnLabels: Record<string, string> = {
    joined: t("COLUMN_JOINED"),
    reason: t("COLUMN_REASON"),
  }

  const filterTabs: { key: StatusFilter; label: string; count: number }[] = [
    { key: "all", label: t("ALL"), count: counts.all },
    { key: "active", label: t("ACTIVE"), count: counts.active },
    {
      key: "unsubscribed",
      label: t("UNSUBSCRIBED"),
      count: counts.unsubscribed,
    },
  ]

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex flex-nowrap items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPagination((current) => ({ ...current, pageIndex: 0 }))
              }}
              placeholder={t("SEARCH_PLACEHOLDER")}
              aria-label={t("SEARCH_PLACEHOLDER")}
              className="h-9 w-full rounded-full border-0 bg-muted/60 ps-9 pe-9 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("")
                  setPagination((current) => ({ ...current, pageIndex: 0 }))
                }}
                className="absolute inset-e-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                aria-label={t("CLEAR_SEARCH")}
              >
                <XIcon className="size-3.5" />
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-9 gap-1 rounded-full bg-muted/50 px-3 text-xs text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <RotateCcwIcon className="size-3" />
                <span className="hidden md:inline">{t("ALL")}</span>
              </Button>
            )}

            <div className="shrink-0 sm:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-full border-0 bg-muted/60 shadow-none"
                    aria-label={t("FILTER_BUTTON")}
                  >
                    <FilterIcon className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-40 rounded-2xl text-xs"
                >
                  {filterTabs.map((tab) => (
                    <DropdownMenuItem
                      key={tab.key}
                      onClick={() => {
                        setFilter(tab.key)
                        setPagination((current) => ({
                          ...current,
                          pageIndex: 0,
                        }))
                      }}
                      className="flex cursor-pointer items-center justify-between rounded-xl"
                    >
                      <span>{tab.label}</span>
                      <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px]"
                      >
                        {tab.count}
                      </Badge>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFilter(tab.key)
                    setPagination((current) => ({ ...current, pageIndex: 0 }))
                  }}
                  aria-pressed={filter === tab.key}
                  className={cn(
                    "inline-flex h-full cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition-colors",
                    filter === tab.key
                      ? "bg-foreground font-semibold text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {tab.label}
                  <span
                    className={cn(
                      "ms-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      filter === tab.key
                        ? "bg-background/20 text-background"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 shrink-0 rounded-full border-0 bg-muted/60 shadow-none hover:bg-muted"
                  title={t("TOGGLE_COLUMNS")}
                >
                  <Columns3Icon className="size-3.5" />
                  <span className="sr-only">{t("TOGGLE_COLUMNS")}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-40 rounded-2xl text-xs"
              >
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(visible) =>
                        column.toggleVisibility(Boolean(visible))
                      }
                      className="rounded-xl"
                    >
                      {columnLabels[column.id] ?? column.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              type="button"
              size="sm"
              className="h-9 shrink-0 gap-1.5 rounded-full px-4 text-xs shadow-none"
              disabled={selectedIds.length === 0}
              onClick={() => openComposer(selectedIds)}
              title={t("SEND_SELECTED", { count: selectedIds.length })}
            >
              <MailIcon className="size-3.5" />
              <span className="hidden sm:inline">
                {t("SEND_SELECTED", { count: selectedIds.length })}
              </span>
              <span className="sm:hidden">{selectedIds.length}</span>
            </Button>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 bg-primary/8 px-4 py-2">
            <p className="text-xs text-foreground">
              {t("SELECTED_COUNT", {
                selected: selectedIds.length,
                limit: NEWSLETTER_EMAIL_BATCH_LIMIT,
              })}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 rounded-full px-3 text-xs hover:bg-background/80"
              onClick={() => setSelectedIds([])}
            >
              {t("CLEAR_SELECTION")}
            </Button>
          </div>
        )}

        <div
          ref={tableScrollRef}
          className="overflow-x-auto [overflow-anchor:none]"
        >
          <Table className="w-full border-separate border-spacing-0">
            <TableHeader>
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id} className="hover:bg-transparent">
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="h-11 border-b border-border/50 bg-muted/35 px-4 text-xs font-medium text-muted-foreground"
                    >
                      {header.isPlaceholder
                        ? null
                        : flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                    </TableHead>
                  ))}
                </TableRow>
              ))}
            </TableHeader>
            <TableBody className="[&_td]:border-b [&_td]:border-border/40 [&_tr:last-child_td]:border-0">
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="transition-colors hover:bg-muted/35"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="px-4 py-3">
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell
                    colSpan={columns.length}
                    className="h-32 text-center text-xs text-muted-foreground"
                  >
                    {t("NO_SUBSCRIBERS_FOUND")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex w-full flex-nowrap items-center justify-between gap-2 rounded-3xl bg-background px-4 py-2.5">
        <div className="flex min-w-0 shrink items-center gap-1.5 text-[11px] text-muted-foreground sm:gap-2 sm:text-xs">
          <Label
            htmlFor="newsletter-rows-per-page"
            className="text-xs font-medium whitespace-nowrap max-sm:sr-only"
          >
            {t("ROWS_PER_PAGE")}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-18 shrink-0 rounded-full border-0 bg-muted/60 text-xs shadow-none"
              id="newsletter-rows-per-page"
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="rounded-2xl text-xs">
              <SelectGroup>
                {[10, 20, 30, 40, 50].map((pageSize) => (
                  <SelectItem
                    key={pageSize}
                    value={`${pageSize}`}
                    className="rounded-xl text-xs"
                  >
                    {pageSize}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <span className="ms-1.5 shrink-0 whitespace-nowrap tabular-nums sm:ms-2">
            {t("PAGE_COUNTER", {
              page: table.getState().pagination.pageIndex + 1,
              total: table.getPageCount() || 1,
            })}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            variant="ghost"
            className="hidden size-8 rounded-full bg-muted/50 p-0 hover:bg-muted sm:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            title={t("FIRST_PAGE")}
          >
            <ChevronsLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("FIRST_PAGE")}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-full bg-muted/50 hover:bg-muted"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            title={t("PREVIOUS_PAGE")}
          >
            <ChevronLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("PREVIOUS_PAGE")}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-full bg-muted/50 hover:bg-muted"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            title={t("NEXT_PAGE")}
          >
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("NEXT_PAGE")}</span>
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 rounded-full bg-muted/50 hover:bg-muted sm:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            title={t("LAST_PAGE")}
          >
            <ChevronsRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("LAST_PAGE")}</span>
          </Button>
        </div>
      </div>

      <SendNewsletterDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        recipientIds={recipientIds}
        onSuccess={(sentIds) => {
          setSelectedIds((current) =>
            current.filter((id) => !sentIds.includes(id))
          )
        }}
      />
    </div>
  )
}
