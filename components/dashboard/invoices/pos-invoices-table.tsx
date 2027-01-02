// المسار: components/dashboard/invoices/pos-invoices-table.tsx
"use client"

/**
 * @file components/dashboard/invoices/pos-invoices-table.tsx
 * @description Standard TanStack Table v8 data table for browsing POS sales invoices.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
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
  LoaderCircleIcon,
  MoreHorizontalIcon,
  PrinterIcon,
  ReceiptTextIcon,
  RotateCcwIcon,
  SearchIcon,
  UserIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import type {
  PosInvoiceDetails,
  PosInvoiceListItem,
} from "@/lib/actions/invoices/types"
import { printReceipt, type ReceiptData } from "@/components/pos/mobile/receipt"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { StorageImage } from "@/components/shared/storage-image"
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
import { getPosInvoiceById } from "@/lib/actions/invoices/queries/get-pos-invoice-by-id"

type PosFilterTab = "all" | "paid" | "credit" | "refunded"

const HIDEABLE_COLUMNS = [
  "sale_number",
  "cashier_name",
  "payment_method",
  "created_at",
]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function normalizePaymentMethod(
  method: string | null | undefined
): ReceiptData["paymentMethod"] {
  if (method === "credit" || method === "mixed") return method
  return "cash"
}

function buildReceiptData(invoice: PosInvoiceDetails): ReceiptData {
  const paymentMethod = normalizePaymentMethod(invoice.paymentMethod)
  const subtotal = Number(invoice.subtotalAmount ?? invoice.totalAmount ?? 0)
  const discount = Number(invoice.discountAmount ?? 0)
  const total = Number(invoice.totalAmount ?? Math.max(0, subtotal - discount))
  const paid = Number(
    invoice.paidAmount ?? (paymentMethod === "cash" ? total : 0)
  )
  const creditAmount = Number(invoice.creditAmount ?? Math.max(0, total - paid))
  const tendered = Number(invoice.totalAmount ?? paid)
  const debtPayment =
    "debtPayment" in invoice && typeof invoice.debtPayment === "number"
      ? invoice.debtPayment
      : Math.max(0, tendered - paid)
  const change =
    "changeAmount" in invoice && typeof invoice.changeAmount === "number"
      ? invoice.changeAmount
      : Math.max(0, tendered - total)
  const newBalance =
    "customerBalanceAfter" in invoice &&
    typeof invoice.customerBalanceAfter === "number"
      ? invoice.customerBalanceAfter
      : null

  return {
    saleNumber: invoice.saleNumber,
    date: new Date(invoice.createdAt),
    items: invoice.items.map((item) => ({
      name: item.variantName
        ? `${item.productName} - ${item.variantName}`
        : item.productName,
      quantity: Number(item.quantity ?? 0),
      unitPrice: Number(item.unitPrice ?? 0),
      total: Number(item.lineTotal ?? 0),
    })),
    subtotal,
    discount,
    paymentMethod,
    received: paymentMethod === "cash" ? tendered : paid,
    change,
    customerName: invoice.customerName ?? null,
    creditAmount,
    debtPayment,
    newBalance,
  }
}

function SortableHeader({
  column,
  label,
  align = "start",
}: {
  column: Column<PosInvoiceListItem, unknown>
  label: string
  align?: "start" | "end"
}) {
  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className={cn(
        "inline-flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground",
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

interface PosInvoicesTableProps {
  data: PosInvoiceListItem[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function PosInvoicesTable({
  data,
  initialIsMobile = false,
  header,
}: PosInvoicesTableProps) {
  const t = useTranslations("PosInvoicesManagement")
  const tDetails = useTranslations("PosInvoiceDetails")
  const locale = useLocale()
  const format = useFormatter()
  const router = useRouter()
  const isMobile = useIsMobile()

  const [currentTab, setCurrentTab] = React.useState<PosFilterTab>("all")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [printingInvoiceId, setPrintingInvoiceId] = React.useState<
    string | null
  >(null)
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "created_at", desc: true },
  ])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initial: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((colId) => {
        initial[colId] = !initialIsMobile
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
  }, [data])

  React.useEffect(() => {
    setColumnVisibility((prev) => {
      const next: VisibilityState = { ...prev }
      HIDEABLE_COLUMNS.forEach((colId) => {
        next[colId] = !isMobile
      })
      return next
    })

    setPagination((prev) => ({
      ...prev,
      pageSize: isMobile ? 20 : 10,
      pageIndex: 0,
    }))
  }, [isMobile])

  const handlePrintInvoice = React.useCallback(
    async (invoiceId: string) => {
      if (printingInvoiceId) return
      setPrintingInvoiceId(invoiceId)

      try {
        const res = await getPosInvoiceById(invoiceId)
        if (!res.success || !res.data) {
          toast.error(tDetails("PRINT_ERROR"))
          return
        }

        await printReceipt(buildReceiptData(res.data))
      } catch (error) {
        console.error("[PosInvoicesTable] thermal print failed:", error)
        toast.error(tDetails("PRINT_ERROR"))
      } finally {
        setPrintingInvoiceId(null)
      }
    },
    [printingInvoiceId, tDetails]
  )

  const counts = React.useMemo(() => {
    let paid = 0
    let credit = 0
    let refunded = 0
    for (const row of data) {
      if (row.status === "paid") paid += 1
      else if (row.status === "credit" || row.status === "partial") credit += 1
      else if (
        row.status === "refunded" ||
        row.status === "partially_refunded" ||
        row.status === "voided"
      ) {
        refunded += 1
      }
    }
    return { all: data.length, paid, credit, refunded }
  }, [data])

  const filteredData = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return data.filter((row) => {
      if (currentTab === "paid" && row.status !== "paid") return false
      if (
        currentTab === "credit" &&
        row.status !== "credit" &&
        row.status !== "partial"
      ) {
        return false
      }
      if (
        currentTab === "refunded" &&
        row.status !== "refunded" &&
        row.status !== "partially_refunded" &&
        row.status !== "voided"
      ) {
        return false
      }

      if (!q) return true
      return (
        row.saleNumber.toLowerCase().includes(q) ||
        row.customerName.toLowerCase().includes(q) ||
        (row.customerPhone ?? "").toLowerCase().includes(q) ||
        row.cashierName.toLowerCase().includes(q) ||
        (row.notes ?? "").toLowerCase().includes(q)
      )
    })
  }, [data, currentTab, searchQuery])

  const hasActiveFilters = currentTab !== "all" || Boolean(searchQuery.trim())

  const resetFilters = React.useCallback(() => {
    captureScrollPosition()
    setCurrentTab("all")
    setSearchQuery("")
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }, [captureScrollPosition])

  const selectTab = React.useCallback(
    (tab: PosFilterTab) => {
      captureScrollPosition()
      setCurrentTab(tab)
      setPagination((prev) => ({ ...prev, pageIndex: 0 }))
    },
    [captureScrollPosition]
  )

  const getInvoiceHref = React.useCallback(
    (id: string) => `/${locale}/dashboard/invoices/${id}`,
    [locale]
  )

  const columns = React.useMemo<ColumnDef<PosInvoiceListItem>[]>(
    () => [
      {
        id: "customer_name",
        accessorKey: "customerName",
        enableHiding: false,
        header: t("COLUMN_CUSTOMER"),
        cell: ({ row }) => {
          const inv = row.original
          return (
            <div className="flex min-w-0 items-center justify-start gap-2.5 text-start">
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70 text-foreground">
                {inv.customerAvatar ? (
                  <StorageImage
                    src={inv.customerAvatar}
                    bucket="avatars"
                    alt={inv.customerName}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-4 text-primary" />
                )}
              </div>
              <div className="flex max-w-44 min-w-0 flex-1 flex-col text-start">
                <span className="truncate text-start text-sm font-medium text-foreground">
                  <bdi>{inv.customerName}</bdi>
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "sale_number",
        accessorKey: "saleNumber",
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_SALE")} />
        ),
        cell: ({ row }) => {
          const inv = row.original
          return (
            <div className="flex min-w-0 items-center justify-start text-start">
              <Link
                href={getInvoiceHref(inv.id)}
                onClick={(e) => e.stopPropagation()}
                className="truncate text-start font-mono text-xs font-semibold text-foreground hover:text-primary hover:underline"
              >
                <bdi dir="ltr">#{inv.saleNumber}</bdi>
              </Link>
            </div>
          )
        },
      },
      {
        id: "cashier_name",
        accessorKey: "cashierName",
        enableHiding: true,
        header: t("COLUMN_CASHIER"),
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground">
            {row.original.cashierName}
          </span>
        ),
      },
      {
        id: "payment_method",
        accessorKey: "paymentMethod",
        enableHiding: true,
        header: t("COLUMN_PAYMENT_METHOD"),
        cell: ({ row }) => (
          <span className="inline-flex rounded-full bg-muted/60 px-2.5 py-0.5 text-[11px] text-muted-foreground">
            {t(`METHOD_${row.original.paymentMethod.toUpperCase()}`)}
          </span>
        ),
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
          const badgeClass =
            status === "paid"
              ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
              : status === "refunded" ||
                  status === "partially_refunded" ||
                  status === "voided"
                ? "bg-destructive/12 text-destructive"
                : "bg-amber-500/12 text-amber-700 dark:text-amber-400"

          return (
            <Badge
              variant="outline"
              className={cn(
                "rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                badgeClass
              )}
            >
              {t(`STATUS_${status.toUpperCase()}`)}
            </Badge>
          )
        },
      },
      {
        id: "total_amount",
        accessorKey: "totalAmount",
        enableHiding: false,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_TOTAL")} />
        ),
        cell: ({ row }) => (
          <bdi className="text-xs font-semibold text-foreground tabular-nums">
            {row.original.totalAmount.toLocaleString(locale)} SYP
          </bdi>
        ),
      },
      {
        id: "created_at",
        accessorKey: "createdAt",
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_DATE")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {format.dateTime(new Date(row.original.createdAt), {
              dateStyle: "short",
              timeStyle: "short",
            })}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const inv = row.original
          const href = getInvoiceHref(inv.id)
          const isPrinting = printingInvoiceId === inv.id
          return (
            <div
              className="flex justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
                    aria-label={t("VIEW_INVOICE")}
                  >
                    <MoreHorizontalIcon className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-44 rounded-2xl text-xs"
                >
                  <DropdownMenuItem asChild className="cursor-pointer rounded-xl">
                    <Link href={href}>
                      <EyeIcon className="me-2 size-3.5" />
                      {t("VIEW_INVOICE")}
                    </Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    disabled={Boolean(printingInvoiceId)}
                    onClick={() => void handlePrintInvoice(inv.id)}
                    className="cursor-pointer rounded-xl"
                  >
                    {isPrinting ? (
                      <LoaderCircleIcon className="me-2 size-3.5 animate-spin" />
                    ) : (
                      <PrinterIcon className="me-2 size-3.5" />
                    )}
                    {tDetails("PRINT_BUTTON")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [
      t,
      tDetails,
      locale,
      format,
      getInvoiceHref,
      handlePrintInvoice,
      printingInvoiceId,
    ]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredData,
    columns,
    state: { sorting, columnVisibility, pagination },
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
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

  const columnLabelsMap: Record<string, string> = {
    sale_number: t("COLUMN_SALE"),
    cashier_name: t("COLUMN_CASHIER"),
    payment_method: t("COLUMN_PAYMENT_METHOD"),
    created_at: t("COLUMN_DATE"),
  }

  const filterTabs: Array<[PosFilterTab, string, number]> = [
    ["all", t("FILTER_ALL"), counts.all],
    ["paid", t("FILTER_PAID"), counts.paid],
    ["credit", t("FILTER_CREDIT"), counts.credit],
    ["refunded", t("FILTER_REFUNDED"), counts.refunded],
  ]

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex w-full items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                table.setPageIndex(0)
              }}
              placeholder={t("SEARCH_PLACEHOLDER")}
              className="h-9 w-full rounded-full border-0 bg-muted/60 ps-9 pe-9 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("")
                  table.setPageIndex(0)
                }}
                className="absolute inset-e-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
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

            <div className="block sm:hidden">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="outline"
                    size="icon"
                    className="size-9 rounded-full border-0 bg-muted/60 shadow-none"
                  >
                    <FilterIcon className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-40 rounded-2xl text-xs"
                >
                  {filterTabs.map(([key, label, count]) => (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => selectTab(key)}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl",
                        currentTab === key && "bg-muted font-semibold"
                      )}
                    >
                      <span>{label}</span>
                      <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px]"
                      >
                        {count}
                      </Badge>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {filterTabs.map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => selectTab(key)}
                  className={cn(
                    "inline-flex h-full cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition-colors",
                    currentTab === key
                      ? "bg-foreground font-semibold text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {label}
                  <span
                    className={cn(
                      "ms-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      currentTab === key
                        ? "bg-background/20 text-background"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {count}
                  </span>
                </button>
              ))}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 rounded-full border-0 bg-muted/60 shadow-none hover:bg-muted"
                >
                  <Columns3Icon className="size-3.5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-40 rounded-2xl text-xs"
              >
                {table
                  .getAllColumns()
                  .filter(
                    (col) =>
                      typeof col.accessorFn !== "undefined" && col.getCanHide()
                  )
                  .map((col) => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      checked={col.getIsVisible()}
                      onCheckedChange={(v) => col.toggleVisibility(Boolean(v))}
                      className="rounded-xl"
                    >
                      {columnLabelsMap[col.id] ?? col.id}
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
                      colSpan={header.colSpan}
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
                    onClick={() => router.push(getInvoiceHref(row.original.id))}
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
                    <div className="flex flex-col items-center gap-1.5">
                      <ReceiptTextIcon className="size-5 opacity-60" />
                      <span>{t("NO_INVOICES_FOUND")}</span>
                    </div>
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
            htmlFor="pos-invoices-rows-per-page"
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
              id="pos-invoices-rows-per-page"
              className="h-8 w-18 shrink-0 rounded-full border-0 bg-muted/60 text-xs shadow-none"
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
            size="icon"
            className="hidden size-8 rounded-full bg-muted/50 hover:bg-muted sm:flex"
            onClick={() => table.setPageIndex(0)}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronsLeftIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-full bg-muted/50 hover:bg-muted"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
          >
            <ChevronLeftIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="size-8 rounded-full bg-muted/50 hover:bg-muted"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
          >
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            className="hidden size-8 rounded-full bg-muted/50 hover:bg-muted sm:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
          >
            <ChevronsRightIcon className="size-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  )
}