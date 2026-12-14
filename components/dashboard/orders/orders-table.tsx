"use client"

/**
 * @file components/dashboard/orders/orders-table.tsx
 * @description Standard TanStack Table v8 data table for admin order & Sham Cash receipt management.
 */

import * as React from "react"
import { useRouter } from "next/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import {
  ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Columns3Icon,
  EyeIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PackageIcon,
  ReceiptIcon,
  SearchIcon,
  XIcon,
} from "lucide-react"

import type {
  OrderStatus,
  OrderWithItems,
  PaymentStatus,
} from "@/lib/actions/orders"
import { formatOrderAmount } from "@/lib/utils/format-order-amount"
import { formatPhoneDisplay } from "@/lib/utils/phone"
import { useIsMobile } from "@/hooks/use-mobile"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { OrderReviewDialog } from "./order-review-dialog"

const HIDEABLE_COLUMNS = [
  "customer_name",
  "city",
  "payment_status",
  "total_amount",
  "created_at",
]

interface OrdersTableProps {
  data: OrderWithItems[]
  initialIsMobile?: boolean
}

export function OrdersTable({
  data: initialData,
  initialIsMobile = false,
}: OrdersTableProps) {
  const t = useTranslations("OrdersManagement")
  const locale = useLocale()
  const format = useFormatter()
  const isMobile = useIsMobile()
  const router = useRouter()

  const [statusOverrides, setStatusOverrides] = React.useState<
    Record<string, { status: OrderStatus; payment_status: PaymentStatus }>
  >({})
  const [currentTab, setCurrentTab] = React.useState<
    "all" | "pending" | "active" | "delivered"
  >("all")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [selectedOrderId, setSelectedOrderId] = React.useState<string | null>(
    null
  )

  const data = React.useMemo(
    () =>
      initialData.map((order) =>
        statusOverrides[order.id]
          ? { ...order, ...statusOverrides[order.id] }
          : order
      ),
    [initialData, statusOverrides]
  )

  const selectedOrder = React.useMemo(
    () =>
      selectedOrderId
        ? (data.find((o) => o.id === selectedOrderId) ?? null)
        : null,
    [data, selectedOrderId]
  )

  const filteredData = React.useMemo(() => {
    return data.filter((item) => {
      if (currentTab === "pending" && item.status !== "pending") return false
      if (
        currentTab === "active" &&
        !["confirmed", "processing", "shipped"].includes(item.status)
      ) {
        return false
      }
      if (currentTab === "delivered" && item.status !== "delivered") {
        return false
      }

      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase().trim()
      return (
        item.order_number.toLowerCase().includes(q) ||
        item.customer_name.toLowerCase().includes(q) ||
        item.customer_phone.toLowerCase().includes(q) ||
        item.city.toLowerCase().includes(q)
      )
    })
  }, [data, currentTab, searchQuery])

  const pendingCount = React.useMemo(
    () => data.filter((o) => o.status === "pending").length,
    [data]
  )
  const activeCount = React.useMemo(
    () =>
      data.filter((o) =>
        ["confirmed", "processing", "shipped"].includes(o.status)
      ).length,
    [data]
  )
  const deliveredCount = React.useMemo(
    () => data.filter((o) => o.status === "delivered").length,
    [data]
  )

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initialVisibility: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((colId) => {
        initialVisibility[colId] = !initialIsMobile
      })
      return initialVisibility
    })

  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: initialIsMobile ? 20 : 10,
  })

  React.useEffect(() => {
    setColumnVisibility((prev) => {
      const nextVisibility: VisibilityState = { ...prev }
      HIDEABLE_COLUMNS.forEach((colId) => {
        nextVisibility[colId] = !isMobile
      })
      return nextVisibility
    })

    setPagination((prev) => ({
      ...prev,
      pageSize: isMobile ? 20 : 10,
      pageIndex: 0,
    }))
  }, [isMobile])

  const columns = React.useMemo<ColumnDef<OrderWithItems>[]>(
    () => [
      {
        id: "order_number",
        accessorKey: "order_number",
        enableHiding: false,
        header: t("COLUMN_ORDER"),
        cell: ({ row }) => {
          const order = row.original
          return (
            <div className="flex items-center gap-2.5">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-foreground">
                <PackageIcon className="size-3.5 text-primary" />
              </div>
              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={() => setSelectedOrderId(order.id)}
                  dir="ltr"
                  className="text-start font-mono text-xs font-semibold text-foreground hover:text-primary hover:underline"
                >
                  #{order.order_number}
                </button>
                <span className="text-[11px] text-muted-foreground">
                  {t("ITEMS_COUNT", { count: order.items.length })}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "customer_name",
        accessorKey: "customer_name",
        enableHiding: true,
        header: t("COLUMN_CUSTOMER"),
        cell: ({ row }) => (
          <div className="flex max-w-45 flex-col">
            <span className="truncate text-xs font-medium text-foreground">
              {row.original.customer_name}
            </span>
            <bdi
              dir="ltr"
              className="truncate text-start text-[11px] text-muted-foreground"
            >
              {formatPhoneDisplay(row.original.customer_phone)}
            </bdi>
          </div>
        ),
      },
      {
        id: "city",
        accessorKey: "city",
        enableHiding: true,
        header: t("COLUMN_CITY"),
        cell: ({ row }) => (
          <span className="text-xs text-foreground">{row.original.city}</span>
        ),
      },
      {
        id: "payment_status",
        accessorKey: "payment_status",
        enableHiding: true,
        header: t("COLUMN_PAYMENT"),
        cell: ({ row }) => {
          const order = row.original
          const isPaid = order.payment_status === "paid"
          return (
            <div className="flex items-center gap-1.5">
              <Badge
                variant="outline"
                className={`px-2 py-0.5 text-[11px] font-normal ${
                  isPaid
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400"
                    : "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-400"
                }`}
              >
                {t(`PAYMENT_STATUS_${order.payment_status.toUpperCase()}`)}
              </Badge>
              {order.payment_receipt_url && (
                <span title={t("HAS_RECEIPT_TOOLTIP")} className="text-primary">
                  <ReceiptIcon className="size-3.5" />
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: "status",
        accessorKey: "status",
        enableHiding: false,
        header: t("COLUMN_STATUS"),
        cell: ({ row }) => {
          const status = row.original.status
          return (
            <Badge
              variant="outline"
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${ORDER_STATUS_STYLES[status]}`}
            >
              {t(`STATUS_${status.toUpperCase()}`)}
            </Badge>
          )
        },
      },
      {
        id: "total_amount",
        accessorKey: "total_amount",
        enableHiding: true,
        header: t("COLUMN_TOTAL"),
        cell: ({ row }) => (
          <bdi className="text-xs font-semibold text-foreground tabular-nums">
            {formatOrderAmount(
              row.original.total_amount,
              row.original.currency_code,
              locale
            )}
          </bdi>
        ),
      },
      {
        id: "created_at",
        accessorKey: "created_at",
        enableHiding: true,
        header: t("COLUMN_DATE"),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {format.dateTime(new Date(row.original.created_at), {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => null,
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex items-center justify-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex size-7 text-muted-foreground data-[state=open]:bg-muted"
                  size="icon"
                >
                  <MoreHorizontalIcon className="size-4" />
                  <span className="sr-only">{t("ACTIONS_LABEL")}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 text-xs">
                <DropdownMenuItem
                  className="cursor-pointer"
                  onClick={() => setSelectedOrderId(row.original.id)}
                >
                  <EyeIcon className="me-2 size-3.5" />
                  {t("REVIEW_ORDER_ACTION")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [t, locale, format]
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: {
      sorting,
      columnVisibility,
      columnFilters,
      pagination,
    },
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const columnLabelsMap: Record<string, string> = {
    order_number: t("COLUMN_ORDER"),
    customer_name: t("COLUMN_CUSTOMER"),
    city: t("COLUMN_CITY"),
    payment_status: t("COLUMN_PAYMENT"),
    status: t("COLUMN_STATUS"),
    total_amount: t("COLUMN_TOTAL"),
    created_at: t("COLUMN_DATE"),
  }

  return (
    <div className="flex w-full flex-col justify-start gap-4">
      <div className="flex w-full items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="absolute inset-s-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={t("SEARCH_PLACEHOLDER")}
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value)
              table.setPageIndex(0)
            }}
            className="h-8 w-full ps-8 pe-8 text-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("")
                table.setPageIndex(0)
              }}
              className="absolute inset-e-2 top-1/2 -translate-y-1/2 cursor-pointer text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div className="block sm:hidden">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon" className="size-8">
                  <FilterIcon className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40 text-xs">
                {(
                  [
                    ["all", t("FILTER_ALL"), data.length],
                    ["pending", t("FILTER_PENDING"), pendingCount],
                    ["active", t("FILTER_ACTIVE"), activeCount],
                    ["delivered", t("FILTER_DELIVERED"), deliveredCount],
                  ] as const
                ).map(([key, label, count]) => (
                  <DropdownMenuItem
                    key={key}
                    onClick={() => {
                      setCurrentTab(key)
                      table.setPageIndex(0)
                    }}
                    className="flex cursor-pointer items-center justify-between"
                  >
                    <span>{label}</span>
                    <Badge variant="secondary" className="px-1 py-0 text-[10px]">
                      {count}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden h-8 items-center overflow-hidden rounded-md border border-input bg-background p-0.5 sm:inline-flex">
            {(
              [
                ["all", t("FILTER_ALL"), data.length],
                ["pending", t("FILTER_PENDING"), pendingCount],
                ["active", t("FILTER_ACTIVE"), activeCount],
                ["delivered", t("FILTER_DELIVERED"), deliveredCount],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setCurrentTab(key)
                  table.setPageIndex(0)
                }}
                className={`inline-flex h-full items-center justify-center rounded-sm px-2.5 text-xs font-medium transition-colors ${
                  currentTab === key
                    ? "bg-muted font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                {label}
                <Badge
                  variant="secondary"
                  className="ms-1.5 px-1.5 py-0 text-[10px]"
                >
                  {count}
                </Badge>
              </button>
            ))}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="size-8">
                <Columns3Icon className="size-3.5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-40 text-xs">
              {table
                .getAllColumns()
                .filter(
                  (column) =>
                    typeof column.accessorFn !== "undefined" &&
                    column.getCanHide()
                )
                .map((column) => (
                  <DropdownMenuCheckboxItem
                    key={column.id}
                    checked={column.getIsVisible()}
                    onCheckedChange={(value) =>
                      column.toggleVisibility(Boolean(value))
                    }
                  >
                    {columnLabelsMap[column.id] || column.id}
                  </DropdownMenuCheckboxItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <div className="overflow-x-auto">
          <Table className="w-full">
            <TableHeader className="bg-muted/40">
              {table.getHeaderGroups().map((headerGroup) => (
                <TableRow key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <TableHead
                      key={header.id}
                      colSpan={header.colSpan}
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
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className="transition-colors hover:bg-muted/20"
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
                    {t("NO_ORDERS_FOUND")}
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
            htmlFor="orders-rows-per-page"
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
              id="orders-rows-per-page"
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
          >
            <ChevronsLeftIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeftIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            className="hidden size-8 sm:flex"
            size="icon"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            <ChevronsRightIcon className="size-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      <OrderReviewDialog
        key={selectedOrder?.id ?? "closed"}
        order={selectedOrder}
        open={selectedOrder !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) setSelectedOrderId(null)
        }}
        onOrderUpdated={(orderId, status, payment_status) => {
          setStatusOverrides((prev) => ({
            ...prev,
            [orderId]: { status, payment_status },
          }))
          router.refresh()
        }}
      />
    </div>
  )
}