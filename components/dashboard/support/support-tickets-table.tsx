"use client"

/**
 * @file components/dashboard/support/support-tickets-table.tsx
 * @role Client data table for managing customer support tickets in the admin dashboard.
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
import { useFormatter, useTranslations } from "next-intl"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CheckCircle2Icon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  ClockIcon,
  Columns3Icon,
  EyeIcon,
  FilterIcon,
  HeadsetIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  SearchIcon,
  XCircleIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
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
import { StorageImage } from "@/components/shared/storage-image"
import { useIsMobile } from "@/hooks/use-mobile"
import type { AdminSupportTicketRow } from "@/lib/actions/support_tickets/admin"
import { cn } from "@/lib/utils"
import { TicketThreadDialog } from "./ticket-thread-dialog"
import { CloseTicketDialog } from "./close-ticket-dialog"

type TicketFilter = "all" | AdminSupportTicketRow["status"]
const HIDEABLE_COLUMNS = ["subject", "last_message_at"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

const SUPPORT_TABLE_ACCENT = "bg-violet-600"

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminSupportTicketRow, unknown>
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

interface SupportTicketsTableProps {
  initialTickets: AdminSupportTicketRow[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function SupportTicketsTable({
  initialTickets,
  initialIsMobile = false,
  header,
}: SupportTicketsTableProps) {
  const t = useTranslations("SupportManagement")
  const format = useFormatter()
  const isMobile = useIsMobile()

  const [tickets, setTickets] =
    React.useState<AdminSupportTicketRow[]>(initialTickets)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<TicketFilter>("all")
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
  const [activeTicket, setActiveTicket] =
    React.useState<AdminSupportTicketRow | null>(null)
  const [closingTicket, setClosingTicket] =
    React.useState<AdminSupportTicketRow | null>(null)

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
  }, [tickets])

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
    let open = 0
    let answered = 0
    let closed = 0
    for (const ticket of tickets) {
      if (ticket.status === "open") open += 1
      else if (ticket.status === "answered") answered += 1
      else closed += 1
    }
    return { all: tickets.length, open, answered, closed }
  }, [tickets])

  const filteredTickets = React.useMemo(() => {
    const q = search.trim().toLocaleLowerCase()
    return tickets.filter((ticket) => {
      if (filter !== "all" && ticket.status !== filter) return false
      if (!q) return true
      return [
        ticket.ticket_number,
        ticket.subject,
        ticket.customer_name,
        ticket.customer_email,
        ticket.order_number,
      ]
        .filter((v): v is string | number => v !== null && v !== undefined)
        .some((v) => String(v).toLocaleLowerCase().includes(q))
    })
  }, [tickets, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const handleUpdated = React.useCallback(
    (updated: AdminSupportTicketRow) => {
      captureScrollPosition()
      setTickets((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      )
      setActiveTicket((prev) => (prev?.id === updated.id ? updated : prev))
    },
    [captureScrollPosition]
  )

  const columns = React.useMemo<ColumnDef<AdminSupportTicketRow>[]>(
    () => [
      {
        id: "customer",
        accessorFn: (ticket) =>
          ticket.customer_name || ticket.customer_email || ticket.user_id,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CUSTOMER")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const ticket = row.original
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full",
                  ticket.customer_avatar ? "bg-muted/70" : SUPPORT_TABLE_ACCENT
                )}
              >
                {ticket.customer_avatar ? (
                  <StorageImage
                    src={ticket.customer_avatar}
                    bucket="avatars"
                    alt={ticket.customer_name || ticket.subject}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <HeadsetIcon className="size-4 text-white" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-0.5 text-xs">
                <span className="truncate font-medium text-foreground">
                  {ticket.customer_name || ticket.user_id}
                </span>
                {ticket.customer_email && (
                  <span className="truncate text-[11px] text-muted-foreground">
                    {ticket.customer_email}
                  </span>
                )}
              </div>
            </div>
          )
        },
      },
      {
        id: "subject",
        accessorFn: (ticket) => ticket.subject,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_TICKET")} />
        ),
        cell: ({ row }) => {
          const ticket = row.original
          return (
            <div className="flex min-w-0 flex-col items-start gap-0.5">
              <span className="truncate text-sm font-medium text-foreground">
                {ticket.subject}
              </span>
              <span
                dir="ltr"
                className="truncate font-mono text-[11px] text-muted-foreground"
              >
                #{ticket.ticket_number}
              </span>
            </div>
          )
        },
      },
      {
        id: "last_message_at",
        accessorFn: (ticket) => new Date(ticket.last_message_at).getTime(),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_LAST_ACTIVITY")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {format.dateTime(new Date(row.original.last_message_at), {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (ticket) => ticket.status,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const status = row.original.status
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                status === "open"
                  ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                  : status === "answered"
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                    : "bg-muted/70 text-muted-foreground"
              )}
            >
              {status === "open" ? (
                <ClockIcon className="size-3.5 text-amber-600 dark:text-amber-400" />
              ) : status === "answered" ? (
                <CheckCircle2Icon className="size-3.5 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <XCircleIcon className="size-3.5 text-muted-foreground" />
              )}
              <span>{t(`STATUS_${status.toUpperCase()}`)}</span>
            </Badge>
          )
        },
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const ticket = row.original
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
                  className="w-40 rounded-2xl text-xs"
                >
                  <DropdownMenuItem
                    onClick={() => setActiveTicket(ticket)}
                    className="cursor-pointer rounded-xl"
                  >
                    <EyeIcon className="me-2 size-3.5" />
                    {t("OPEN_THREAD_ACTION")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => setClosingTicket(ticket)}
                    className={cn(
                      "cursor-pointer rounded-xl",
                      ticket.status !== "closed" &&
                        "text-destructive focus:text-destructive"
                    )}
                  >
                    {ticket.status === "closed" ? (
                      <>
                        <CheckCircle2Icon className="me-2 size-3.5" />
                        {t("REOPEN_ACTION")}
                      </>
                    ) : (
                      <>
                        <XCircleIcon className="me-2 size-3.5" />
                        {t("CLOSE_ACTION")}
                      </>
                    )}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [format, t]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredTickets,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (ticket) => ticket.id,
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
    subject: t("COLUMN_TICKET"),
    last_message_at: t("COLUMN_LAST_ACTIVITY"),
    status: t("COLUMN_STATUS"),
  }

  const filterTabs: { key: TicketFilter; label: string; count: number }[] = [
    { key: "all", label: t("FILTER_ALL"), count: counts.all },
    { key: "open", label: t("FILTER_OPEN"), count: counts.open },
    { key: "answered", label: t("FILTER_ANSWERED"), count: counts.answered },
    { key: "closed", label: t("FILTER_CLOSED"), count: counts.closed },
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
                <span className="hidden md:inline">{t("FILTER_ALL")}</span>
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
                        setPagination((current) => ({ ...current, pageIndex: 0 }))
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
          </div>
        </div>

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
                    onClick={() => setActiveTicket(row.original)}
                    className="cursor-pointer transition-colors hover:bg-muted/35"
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
                    {tickets.length === 0
                      ? t("NO_TICKETS_FOUND")
                      : t("NO_TICKETS_MATCH")}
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
            htmlFor="support-rows-per-page"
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
              id="support-rows-per-page"
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="rounded-2xl text-xs">
              <SelectGroup>
                {[10, 20, 30, 40, 50].map((pageSize) => (
                  <SelectItem
                    key={pageSize}
                    value={`${pageSize}`}
                    className="text-xs"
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

      <TicketThreadDialog
        ticket={activeTicket}
        open={Boolean(activeTicket)}
        onOpenChange={(open) => {
          if (!open) setActiveTicket(null)
        }}
        onUpdated={handleUpdated}
        onRequestCloseToggle={(ticket) => setClosingTicket(ticket)}
      />

      <CloseTicketDialog
        ticket={closingTicket}
        open={Boolean(closingTicket)}
        onOpenChange={(open) => {
          if (!open) setClosingTicket(null)
        }}
        onUpdated={handleUpdated}
      />
    </div>
  )
}