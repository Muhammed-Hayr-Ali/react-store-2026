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
const HIDEABLE_COLUMNS = ["subject", "last_message_at", "status"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

const TABLE_KIND_COLORS = {
  categories: "bg-sky-600 border-sky-700/40",
  brands: "bg-amber-600 border-amber-700/40",
  products: "bg-emerald-600 border-emerald-700/40",
  orders: "bg-blue-600 border-blue-700/40",
  users: "bg-teal-600 border-teal-700/40",
  reviews: "bg-rose-600 border-rose-700/40",
  roles: "bg-indigo-600 border-indigo-700/40",
  support: "bg-violet-600 border-violet-700/40",
} as const

const SUPPORT_TABLE_ACCENT = TABLE_KIND_COLORS.support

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
      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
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
}

export function SupportTicketsTable({
  initialTickets,
  initialIsMobile = false,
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
                  "relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[50%] border corner-squircle",
                  SUPPORT_TABLE_ACCENT
                )}
              >
                {ticket.customer_avatar ? (
                  <StorageImage
                    src={ticket.customer_avatar}
                    bucket="avatars"
                    alt={ticket.customer_name || ticket.subject}
                    fill
                    sizes="28px"
                    className="size-full object-cover"
                  />
                ) : (
                  <HeadsetIcon className="size-3.5 text-white" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start text-xs">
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
            <div className="flex min-w-0 flex-col items-start">
              <span className="truncate text-sm font-normal text-foreground">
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
          <span className="text-xs text-muted-foreground tabular-nums">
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
                "gap-1 truncate rounded-full px-2 py-0.5 text-xs leading-tight font-normal",
                status === "open"
                  ? "border-amber-500/30 text-amber-600 dark:text-amber-400"
                  : status === "answered"
                    ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                    : "border-border text-muted-foreground"
              )}
            >
              {status === "open" ? (
                <ClockIcon className="size-3 text-amber-500" />
              ) : status === "answered" ? (
                <CheckCircle2Icon className="size-3 text-emerald-500" />
              ) : (
                <XCircleIcon className="size-3 text-muted-foreground" />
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
                    className="size-7 text-muted-foreground data-[state=open]:bg-muted"
                    aria-label={t("ACTIONS_LABEL")}
                  >
                    <MoreHorizontalIcon className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-40 text-xs">
                  <DropdownMenuItem
                    onClick={() => setActiveTicket(ticket)}
                    className="cursor-pointer"
                  >
                    <EyeIcon className="me-2 size-3.5" />
                    {t("OPEN_THREAD_ACTION")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => setClosingTicket(ticket)}
                    className={cn(
                      "cursor-pointer",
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
    <div className="space-y-4">
      <div className="flex flex-nowrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="absolute inset-s-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPagination((current) => ({ ...current, pageIndex: 0 }))
            }}
            placeholder={t("SEARCH_PLACEHOLDER")}
            aria-label={t("SEARCH_PLACEHOLDER")}
            className="h-8 w-full ps-8 pe-8 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("")
                setPagination((current) => ({ ...current, pageIndex: 0 }))
              }}
              className="absolute inset-e-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
              aria-label={t("CLEAR_SEARCH")}
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={resetFilters}
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3" />
              <span className="hidden md:inline">{t("FILTER_ALL")}</span>
            </Button>
          )}

          {/* فلتر الجوال */}
          <div className="shrink-0 sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-8"
                  aria-label={t("FILTER_BUTTON")}
                >
                  <FilterIcon className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 text-xs">
                {filterTabs.map((tab) => (
                  <DropdownMenuItem
                    key={tab.key}
                    onClick={() => {
                      setFilter(tab.key)
                      setPagination((current) => ({ ...current, pageIndex: 0 }))
                    }}
                    className="flex cursor-pointer items-center justify-between"
                  >
                    <span>{tab.label}</span>
                    <Badge variant="secondary" className="px-1 py-0 text-[10px]">
                      {tab.count}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          {/* فلاتر سطح المكتب */}
          <div className="hidden h-8 shrink-0 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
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
                  "inline-flex h-full items-center justify-center rounded-full px-2.5 text-xs font-medium transition-colors",
                  filter === tab.key
                    ? "bg-muted font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                )}
              >
                {tab.label}
                <Badge
                  variant="secondary"
                  className="ms-1.5 rounded-full px-1.5 py-0 text-[10px]"
                >
                  {tab.count}
                </Badge>
              </button>
            ))}
          </div>

          {/* إظهار/إخفاء الأعمدة */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="size-8 shrink-0"
                title={t("TOGGLE_COLUMNS")}
              >
                <Columns3Icon className="size-3.5" />
                <span className="sr-only">{t("TOGGLE_COLUMNS")}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 text-xs">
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
                  >
                    {columnLabels[column.id] ?? column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* الجدول */}
      <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div
          ref={tableScrollRef}
          className="overflow-x-auto [overflow-anchor:none]"
        >
          <Table className="w-full">
            <TableHeader className="bg-muted/40">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      className="text-xs font-medium text-muted-foreground"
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
            <TableBody>
              {table.getRowModel().rows.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    onClick={() => setActiveTicket(row.original)}
                    className="cursor-pointer transition-colors hover:bg-muted/20"
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TableCell key={cell.id} className="py-2.5">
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
                    className="h-28 text-center text-xs text-muted-foreground"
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

      {/* الترقيم */}
      <div className="flex w-full flex-nowrap items-center justify-between gap-2 px-1">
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
              className="h-8 w-18 shrink-0 text-xs"
              id="support-rows-per-page"
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="text-xs">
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
          <span className="ms-1.5 shrink-0 whitespace-nowrap sm:ms-2">
            {t("PAGE_COUNTER", {
              page: table.getState().pagination.pageIndex + 1,
              total: table.getPageCount() || 1,
            })}
          </span>
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
          <Button
            variant="outline"
            className="hidden size-8 p-0 sm:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
            title={t("FIRST_PAGE")}
          >
            <ChevronsLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("FIRST_PAGE")}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            title={t("PREVIOUS_PAGE")}
          >
            <ChevronLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("PREVIOUS_PAGE")}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            title={t("NEXT_PAGE")}
          >
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("NEXT_PAGE")}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="hidden size-8 sm:flex"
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