"use client"

import * as React from "react"
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type PaginationState,
} from "@tanstack/react-table"
import { useLocale, useTranslations } from "next-intl"
import { Eye, MoreHorizontal, Search, X } from "lucide-react"
import { toast } from "sonner"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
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
import { getOrderById, getOrdersList } from "@/lib/actions/orders"
import { OrderDetailsSheet } from "./order-details-sheet"
import {
  OrderStatusSchema,
  type OrderDetails,
  type OrderListItem,
  type OrderStatus,
  type OrdersListResult,
} from "@/lib/validations/orders/schemas"

interface OrdersTableProps {
  initialData: OrdersListResult
}

const ORDER_STATUSES = OrderStatusSchema.options
const STATUS_LABEL_KEYS: Record<OrderStatus, string> = {
  pending: "STATUS_PENDING",
  confirmed: "STATUS_CONFIRMED",
  processing: "STATUS_PROCESSING",
  shipped: "STATUS_SHIPPED",
  delivered: "STATUS_DELIVERED",
  cancelled: "STATUS_CANCELLED",
}

function orderStatusVariant(status: OrderStatus) {
  if (status === "delivered") return "default"
  if (status === "cancelled") return "destructive"
  return "secondary"
}

export function OrdersTable({ initialData }: OrdersTableProps) {
  const t = useTranslations("OrdersManagement")
  const locale = useLocale()
  const [data, setData] = React.useState(initialData)
  const [search, setSearch] = React.useState("")
  const [status, setStatus] = React.useState<OrderStatus | "all">("all")
  const [pagination, setPagination] = React.useState<PaginationState>({
    pageIndex: 0,
    pageSize: initialData.pageSize,
  })
  const [loading, setLoading] = React.useState(false)
  const [loadError, setLoadError] = React.useState(false)
  const [selectedOrder, setSelectedOrder] = React.useState<OrderListItem | null>(
    null
  )
  const [selectedDetails, setSelectedDetails] =
    React.useState<OrderDetails | null>(null)
  const [detailsLoading, setDetailsLoading] = React.useState(false)
  const [detailsError, setDetailsError] = React.useState(false)
  const requestId = React.useRef(0)
  const detailsRequestId = React.useRef(0)

  const openOrder = React.useCallback(
    async (row: OrderListItem) => {
      const currentRequest = ++detailsRequestId.current
      setSelectedOrder(row)
      setSelectedDetails(null)
      setDetailsLoading(true)
      setDetailsError(false)
      try {
        const result = await getOrderById(row.id)
        if (currentRequest !== detailsRequestId.current) return
        if (result.success) {
          setSelectedDetails(result.data)
        } else {
          setDetailsError(true)
        }
      } catch {
        if (currentRequest !== detailsRequestId.current) return
        setDetailsError(true)
        toast.error(t("LOAD_ERROR"))
      } finally {
        if (currentRequest === detailsRequestId.current) {
          setDetailsLoading(false)
        }
      }
    },
    [t]
  )

  const refresh = React.useCallback(async () => {
    const currentRequest = ++requestId.current
    setLoading(true)
    setLoadError(false)
    try {
      const result = await getOrdersList({
        search,
        status: status === "all" ? undefined : status,
        page: pagination.pageIndex + 1,
        pageSize: pagination.pageSize,
      })
      if (currentRequest === requestId.current && result.success) {
        setData(result.data)
      } else if (currentRequest === requestId.current) {
        setLoadError(true)
      }
    } catch {
      if (currentRequest === requestId.current) {
        setLoadError(true)
        toast.error(t("LOAD_ERROR"))
      }
    } finally {
      if (currentRequest === requestId.current) setLoading(false)
    }
  }, [pagination.pageIndex, pagination.pageSize, search, status, t])

  React.useEffect(() => {
    const timer = window.setTimeout(() => void refresh(), 250)
    return () => window.clearTimeout(timer)
  }, [refresh])

  const columns = React.useMemo<ColumnDef<OrderListItem>[]>(
    () => [
      {
        accessorKey: "order_number",
        header: t("COLUMN_ORDER"),
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <span className="font-medium">{row.original.order_number}</span>
            <span className="truncate text-xs text-muted-foreground">
              {row.original.customer_name || t("NOT_PROVIDED")}
            </span>
          </div>
        ),
      },
      {
        id: "customer",
        accessorFn: (row) => row.customer_phone ?? row.customer_email ?? "",
        header: t("COLUMN_CUSTOMER"),
        cell: ({ row }) => (
          <div className="flex flex-col text-sm">
            <span dir="ltr">{row.original.customer_phone || "—"}</span>
            <span dir="ltr" className="text-xs text-muted-foreground">
              {row.original.customer_email || ""}
            </span>
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: t("COLUMN_STATUS"),
        cell: ({ row }) => (
          <Badge variant={orderStatusVariant(row.original.status)}>
            {t(STATUS_LABEL_KEYS[row.original.status])}
          </Badge>
        ),
      },
      {
        accessorKey: "total_amount",
        header: t("COLUMN_TOTAL"),
        cell: ({ row }) =>
          new Intl.NumberFormat(locale, {
            style: "currency",
            currency: row.original.currency_code,
          }).format(row.original.total_amount),
      },
      {
        accessorKey: "created_at",
        header: t("COLUMN_CREATED_AT"),
        cell: ({ row }) =>
          new Intl.DateTimeFormat(locale, {
            dateStyle: "medium",
            timeStyle: "short",
          }).format(new Date(row.original.created_at)),
      },
      {
        id: "actions",
        enableHiding: false,
        cell: ({ row }) => (
          <div className="text-end">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("ACTIONS_LABEL")}
                >
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onClick={() => void openOrder(row.original)}>
                  <Eye className="me-2 size-4" aria-hidden="true" />
                  {t("VIEW_DETAILS")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [locale, openOrder, t]
  )

  const table = useReactTable({
    data: data.rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    pageCount: Math.ceil(data.total / pagination.pageSize),
    state: { pagination },
    onPaginationChange: (updater) => {
      setPagination((current) =>
        typeof updater === "function" ? updater(current) : updater
      )
    },
  })

  const updateRow = (updated: OrderDetails) => {
    setSelectedDetails(updated)
    setData((current) => ({
      ...current,
      rows: current.rows.map((row) =>
        row.id === updated.id ? { ...row, ...updated } : row
      ),
    }))
  }

  const pageCount = Math.max(1, Math.ceil(data.total / pagination.pageSize))

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setPagination((current) => ({ ...current, pageIndex: 0 }))
            }}
            placeholder={t("SEARCH_PLACEHOLDER")}
            aria-label={t("SEARCH_PLACEHOLDER")}
            className="ps-9 pe-9"
          />
          {search && (
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="absolute end-1 top-1/2 -translate-y-1/2"
              aria-label={t("CLEAR_SEARCH")}
              onClick={() => setSearch("")}
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            const parsed = OrderStatusSchema.safeParse(value)
            setStatus(parsed.success ? parsed.data : "all")
            setPagination((current) => ({ ...current, pageIndex: 0 }))
          }}
        >
          <SelectTrigger className="w-full sm:w-56" aria-label={t("FILTER_STATUS")}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t("STATUS_ALL")}</SelectItem>
            {ORDER_STATUSES.map((orderStatus) => (
              <SelectItem key={orderStatus} value={orderStatus}>
                {t(`STATUS_${orderStatus.toUpperCase()}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loadError && (
        <p role="alert" className="text-sm text-destructive">
          {t("LOAD_ERROR")}
        </p>
      )}

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id}>
                    {header.isPlaceholder
                      ? null
                      : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows.length ? (
              table.getRowModel().rows.map((row) => (
                <TableRow key={row.id} data-state={row.getIsSelected() && "selected"}>
                  {row.getVisibleCells().map((cell) => (
                    <TableCell key={cell.id}>
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center">
                  {loading ? t("LOADING_ORDERS") : t("NO_ORDERS")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          {t("ORDER_COUNT", { count: new Intl.NumberFormat(locale).format(data.total) })}
        </p>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || loading}
          >
            {t("PREVIOUS_PAGE")}
          </Button>
          <span className="text-sm text-muted-foreground">
            {t("PAGE_COUNTER", {
              page: pagination.pageIndex + 1,
              total: pageCount,
            })}
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || loading}
          >
            {t("NEXT_PAGE")}
          </Button>
        </div>
      </div>

      <OrderDetailsSheet
        order={selectedDetails}
        orderNumber={selectedOrder?.order_number ?? null}
        open={selectedOrder !== null}
        loading={detailsLoading}
        loadError={detailsError}
        onOpenChange={(open) => {
          if (!open) {
            detailsRequestId.current += 1
            setSelectedOrder(null)
            setSelectedDetails(null)
            setDetailsLoading(false)
            setDetailsError(false)
          }
        }}
        onUpdated={updateRow}
      />
    </section>
  )
}
