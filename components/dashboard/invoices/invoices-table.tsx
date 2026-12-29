// المسار: components/dashboard/invoices/invoices-table.tsx
"use client"

/**
 * @file components/dashboard/invoices/invoices-table.tsx
 * @role Client data table for browsing and inspecting store invoices in the admin dashboard.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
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
  CircleAlertIcon,
  CircleCheckIcon,
  ClockIcon,
  Columns3Icon,
  ExternalLinkIcon,
  FilterIcon,
  MoreHorizontalIcon,
  ReceiptTextIcon,
  RotateCcwIcon,
  SearchIcon,
  UserIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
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
import { StorageImage } from "@/components/shared/storage-image"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import type { InvoiceListItem } from "@/lib/actions/invoices"

type InvoiceFilter = "all" | "paid" | "pending" | "refunded"
const HIDEABLE_COLUMNS = ["payment_method", "items_count"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function SortableHeader({
  column,
  label,
  align = "start",
}: {
  column: Column<InvoiceListItem, unknown>
  label: string
  align?: "start" | "end"
}) {
  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground",
        align === "end" && "ms-auto flex-row-reverse"
      )}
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

interface InvoicesTableProps {
  initialInvoices: InvoiceListItem[]
  initialIsMobile?: boolean
}

export function InvoicesTable({
  initialInvoices,
  initialIsMobile = false,
}: InvoicesTableProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations("InvoicesManagement")
  const isMobile = useIsMobile()

  const [invoices, setInvoices] =
    React.useState<InvoiceListItem[]>(initialInvoices)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<InvoiceFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "created_at", desc: true },
  ])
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
  }, [invoices])

  React.useEffect(() => {
    setInvoices(initialInvoices)
  }, [initialInvoices])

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
    let paid = 0
    let pending = 0
    let refunded = 0
    for (const row of invoices) {
      if (row.paymentStatus === "paid") paid += 1
      else if (row.paymentStatus === "refunded") refunded += 1
      else pending += 1
    }
    return { all: invoices.length, paid, pending, refunded }
  }, [invoices])

  const filteredData = React.useMemo(() => {
    const q = search.trim().toLocaleLowerCase()
    return invoices.filter((row) => {
      if (filter === "paid" && row.paymentStatus !== "paid") return false
      if (
        filter === "pending" &&
        (row.paymentStatus === "paid" || row.paymentStatus === "refunded")
      ) {
        return false
      }
      if (filter === "refunded" && row.paymentStatus !== "refunded")
        return false

      if (!q) return true
      return [
        row.orderNumber,
        row.customerName,
        row.customerPhone,
        row.paymentReference,
      ]
        .filter(Boolean)
        .some((v) => v!.toLocaleLowerCase().includes(q))
    })
  }, [invoices, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const selectFilter = (nextFilter: InvoiceFilter) => {
    captureScrollPosition()
    setFilter(nextFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const columns = React.useMemo<ColumnDef<InvoiceListItem>[]>(
    () => [
      {
        id: "order_number",
        accessorFn: (row) => row.orderNumber,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_INVOICE")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const invoice = row.original
          const profile = invoice.customerProfile
          const fullName =
            invoice.customerName ||
            [profile?.first_name, profile?.last_name]
              .filter(Boolean)
              .join(" ")
              .trim() ||
            "—"

          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[50%] bg-secondary corner-squircle">
                {profile?.avatar ? (
                  <StorageImage
                    src={profile.avatar}
                    bucket="avatars"
                    alt={fullName}
                    fill
                    sizes="28px"
                    className="size-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-3.5 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start">
                <span className="truncate text-sm font-medium text-foreground tabular-nums">
                  #{invoice.orderNumber}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  {fullName}
                  {invoice.customerPhone ? (
                    <>
                      {" · "}
                      <span dir="ltr">{invoice.customerPhone}</span>
                    </>
                  ) : null}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "items_count",
        accessorFn: (row) => row.itemsCount,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_ITEMS_COUNT")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {row.original.itemsCount.toLocaleString(locale)}
          </span>
        ),
      },
      {
        id: "payment_method",
        accessorFn: (row) => row.paymentMethod,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_PAYMENT_METHOD")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {t(`METHOD_${row.original.paymentMethod.toUpperCase()}`)}
          </span>
        ),
      },
      {
        id: "total_amount",
        accessorFn: (row) => row.totalAmount,
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={`${t("COLUMN_TOTAL")} (SYP)`}
          />
        ),
        enableHiding: false,
        cell: ({ row }) => (
          <span className="text-sm font-semibold text-foreground tabular-nums">
            {row.original.totalAmount.toLocaleString(locale)}
          </span>
        ),
      },
      {
        id: "payment_status",
        accessorFn: (row) => row.paymentStatus,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const status = row.original.paymentStatus
          if (status === "paid") {
            return (
              <Badge
                variant="outline"
                className="gap-1 truncate rounded-full border-emerald-500/30 px-2 py-0.5 text-xs leading-tight font-normal text-emerald-600 dark:text-emerald-400"
              >
                <CircleCheckIcon className="size-3 fill-emerald-500 text-background" />
                {t("PAYMENT_PAID")}
              </Badge>
            )
          }
          if (status === "refunded" || status === "failed") {
            return (
              <Badge
                variant="outline"
                className="gap-1 truncate rounded-full border-destructive/30 px-2 py-0.5 text-xs leading-tight font-normal text-destructive"
              >
                <CircleAlertIcon className="size-3 fill-destructive text-background" />
                {t(`PAYMENT_${status.toUpperCase()}`)}
              </Badge>
            )
          }
          return (
            <Badge
              variant="outline"
              className="gap-1 truncate rounded-full border-amber-500/30 px-2 py-0.5 text-xs leading-tight font-normal text-amber-600 dark:text-amber-400"
            >
              <ClockIcon className="size-3" />
              {t("PAYMENT_PENDING")}
            </Badge>
          )
        },
      },
      {
        id: "created_at",
        accessorFn: (row) => row.createdAt,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_DATE")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {new Intl.DateTimeFormat(locale, {
              year: "numeric",
              month: "short",
              day: "numeric",
            }).format(new Date(row.original.createdAt))}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const invoice = row.original
          const href = `/${locale}/dashboard/invoices/${invoice.id}`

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
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href={href}>
                      <ExternalLinkIcon className="me-2 size-3.5" />
                      {t("VIEW_INVOICE_ACTION")}
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [locale, t]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredData,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (invoice) => invoice.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const columnLabels: Record<string, string> = {
    items_count: t("COLUMN_ITEMS_COUNT"),
    payment_method: t("COLUMN_PAYMENT_METHOD"),
    created_at: t("COLUMN_DATE"),
  }

  const filterTabs: { key: InvoiceFilter; label: string; count: number }[] = [
    { key: "all", label: t("FILTER_ALL"), count: counts.all },
    { key: "paid", label: t("FILTER_PAID"), count: counts.paid },
    { key: "pending", label: t("FILTER_PENDING"), count: counts.pending },
    { key: "refunded", label: t("FILTER_REFUNDED"), count: counts.refunded },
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
                    onClick={() => selectFilter(tab.key)}
                    className={`flex cursor-pointer items-center justify-between ${
                      filter === tab.key ? "bg-muted font-semibold" : ""
                    }`}
                  >
                    <span>{tab.label}</span>
                    <Badge
                      variant="secondary"
                      className="px-1 py-0 text-[10px]"
                    >
                      {tab.count}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden h-8 shrink-0 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => selectFilter(tab.key)}
                aria-pressed={filter === tab.key}
                className={`inline-flex h-full items-center justify-center rounded-full px-2.5 text-xs font-medium transition-colors ${
                  filter === tab.key
                    ? "bg-muted font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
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
                    onClick={() =>
                      router.push(
                        `/${locale}/dashboard/invoices/${row.original.id}`
                      )
                    }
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
                    <div className="flex flex-col items-center gap-2">
                      <ReceiptTextIcon className="size-5 opacity-60" />
                      <p>
                        {invoices.length === 0
                          ? t("NO_INVOICES_FOUND")
                          : t("NO_INVOICES_MATCH")}
                      </p>
                      {hasActiveFilters && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={resetFilters}
                          className="h-8 gap-1 text-xs"
                        >
                          <RotateCcwIcon className="size-3" />
                          {t("FILTER_ALL")}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex w-full flex-nowrap items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 shrink items-center gap-1.5 text-[11px] text-muted-foreground sm:gap-2 sm:text-xs">
          <Label
            htmlFor="invoice-rows-per-page"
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
              id="invoice-rows-per-page"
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
            size="icon"
            className="hidden size-8 sm:flex"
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
    </div>
  )
}
