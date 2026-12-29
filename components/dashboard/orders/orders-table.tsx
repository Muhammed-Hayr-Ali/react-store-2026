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
  type Column,
  type ColumnFiltersState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  Columns3Icon,
  EyeIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PackageIcon,
  PrinterIcon,
  ReceiptIcon,
  RotateCcwIcon,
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
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { ORDER_STATUS_STYLES } from "@/components/store/account/orders/order-card"
import { StorageImage } from "@/components/shared/storage-image"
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
import Link from "next/link"
import { APP_ROUTES } from "@/lib/config/app-routes"

const HIDEABLE_COLUMNS = [
  "customer_name",
  "city",
  "payment_status",
  "total_amount",
  "created_at",
]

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
  column: Column<OrderWithItems, unknown>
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
  const [isRefreshing, startRefreshTransition] = React.useTransition()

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
  const [isOpen, setIsOpen] = React.useState(false)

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

  const handleOpenOrderReview = React.useCallback((orderId: string) => {
    setSelectedOrderId(orderId)
    setIsOpen(true)
  }, [])

  const handleOrderUpdated = React.useCallback(
    (
      orderId: string,
      nextStatus: OrderStatus,
      nextPaymentStatus: PaymentStatus
    ) => {
      captureScrollPosition()
      setStatusOverrides((prev) => ({
        ...prev,
        [orderId]: {
          status: nextStatus,
          payment_status: nextPaymentStatus,
        },
      }))
      startRefreshTransition(() => {
        router.refresh()
      })
    },
    [captureScrollPosition, router]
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
  }, [data])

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

  const hasActiveFilters = currentTab !== "all" || Boolean(searchQuery.trim())

  const resetFilters = React.useCallback(() => {
    setCurrentTab("all")
    setSearchQuery("")
  }, [])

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
              <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[50%] bg-secondary text-foreground corner-squircle">
                {order.customer_avatar ? (
                  <StorageImage
                    src={order.customer_avatar}
                    bucket="avatars"
                    alt={order.customer_name}
                    fill
                    sizes="28px"
                    className="size-full object-cover"
                  />
                ) : (
                  <PackageIcon className="size-3.5 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleOpenOrderReview(order.id)
                  }}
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
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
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
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_TOTAL")} />
        ),
        cell: ({ row }) => (
          <bdi className="text-xs font-semibold text-foreground tabular-nums">
            {formatOrderAmount(row.original.total_amount, "SYP", locale)}
          </bdi>
        ),
      },
      {
        id: "created_at",
        accessorKey: "created_at",
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_DATE")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {format.dateTime(new Date(row.original.created_at), {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        ),
      },
      // {
      //   id: "actions",
      //   header: () => null,
      //   enableHiding: false,
      //   cell: ({ row }) => (
      //     <div className="flex items-center justify-end">
      //       <Button
      //         type="button"
      //         variant="outline"
      //         size="sm"
      //         onClick={(e) => {
      //           e.stopPropagation()
      //           handleOpenOrderReview(row.original.id)
      //         }}
      //         aria-label={t("REVIEW_ORDER_ACTION")}
      //         className="h-7 gap-1.5 px-2.5 text-xs font-medium"
      //       >
      //         <EyeIcon className="size-3.5 text-primary" />
      //         <span className="hidden sm:inline">
      //           {t("REVIEW_ORDER_ACTION")}
      //         </span>
      //       </Button>
      //     </div>
      //   ),
      // },

      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const orderId = row.original.id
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
                    onClick={(e) => {
                      e.stopPropagation()
                      handleOpenOrderReview(orderId)
                    }}
                    className="cursor-pointer"
                  >
                    <EyeIcon className="me-2 size-3.5" />
                    {t("REVIEW_ORDER_ACTION")}
                  </DropdownMenuItem>
                  <DropdownMenuItem asChild className="cursor-pointer">
                    <Link href={`${APP_ROUTES.DASHBOARD.ORDERS}/${orderId}`}>
                      <PrinterIcon className="me-2 size-3.5" />
                      {t("VIEW_INVOICE")}
                    </Link>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [t, locale, format, handleOpenOrderReview]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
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

  const pageCount = table.getPageCount()
  React.useEffect(() => {
    if (pageCount > 0 && pagination.pageIndex >= pageCount) {
      setPagination((current) => ({ ...current, pageIndex: pageCount - 1 }))
    }
  }, [pageCount, pagination.pageIndex])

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
          {hasActiveFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                resetFilters()
                table.setPageIndex(0)
              }}
              className="h-8 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcwIcon className="size-3" />
              <span className="hidden md:inline">{t("FILTER_ALL")}</span>
            </Button>
          )}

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
                    <Badge
                      variant="secondary"
                      className="px-1 py-0 text-[10px]"
                    >
                      {count}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden h-8 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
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
                className={`inline-flex h-full items-center justify-center rounded-full px-2.5 text-xs font-medium transition-colors ${
                  currentTab === key
                    ? "bg-muted font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                {label}
                <Badge
                  variant="secondary"
                  className="ms-1.5 rounded-full px-1.5 py-0 text-[10px]"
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

      <div
        className={cn(
          "w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-opacity",
          isRefreshing && "opacity-70"
        )}
      >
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
                    onClick={() => handleOpenOrderReview(row.original.id)}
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
        key={`${selectedOrder?.id ?? "none"}-${isOpen}`}
        order={selectedOrder}
        open={isOpen}
        onOpenChange={setIsOpen}
        onOrderUpdated={handleOrderUpdated}
      />
    </div>
  )
}
