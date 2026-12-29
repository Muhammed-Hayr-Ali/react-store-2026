"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import {
  flexRender,
  getCoreRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table"
import { useLocale, useTranslations } from "next-intl"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  HistoryIcon,
  MoreHorizontalIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  WalletIcon,
  XIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import type {
  PosCreditCustomerRow,
  RecordCreditPaymentPayload,
} from "@/lib/actions/pos-credits"
import { CustomerLedgerSheet } from "./customer-ledger-sheet"
import { RecordCreditPaymentDialog } from "./record-credit-payment-dialog"

type CreditFilter = "all" | "debtors" | "credit" | "blocked"

interface PosCreditsTableProps {
  initialCustomers: PosCreditCustomerRow[]
}

export function PosCreditsTable({ initialCustomers }: PosCreditsTableProps) {
  const router = useRouter()
  const locale = useLocale()
  const t = useTranslations("PosCreditsManagement")

  const [customers, setCustomers] =
    React.useState<PosCreditCustomerRow[]>(initialCustomers)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<CreditFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "balance_due", desc: true },
  ])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [payingCustomer, setPayingCustomer] =
    React.useState<PosCreditCustomerRow | null>(null)
  const [ledgerCustomer, setLedgerCustomer] =
    React.useState<PosCreditCustomerRow | null>(null)

  React.useEffect(() => {
    setCustomers(initialCustomers)
  }, [initialCustomers])

  const filteredData = React.useMemo(() => {
    const q = search.trim().toLocaleLowerCase()
    return customers.filter((row) => {
      if (filter === "debtors" && row.balance_due <= 0) return false
      if (filter === "credit" && row.balance_due >= 0) return false
      if (filter === "blocked" && !row.is_credit_blocked) return false
      if (!q) return true
      return [row.full_name, row.phone, row.email]
        .filter(Boolean)
        .some((v) => v!.toLocaleLowerCase().includes(q))
    })
  }, [customers, filter, search])

  const handlePaymentRecorded = React.useCallback(
    (payload: RecordCreditPaymentPayload) => {
      setCustomers((current) =>
        current.map((row) =>
          row.profile_id === payload.profileId
            ? {
                ...row,
                balance_due: Number(payload.remainingBalance),
                last_activity_at: new Date().toISOString(),
              }
            : row
        )
      )
      router.refresh()
    },
    [router]
  )

  const columns = React.useMemo<ColumnDef<PosCreditCustomerRow>[]>(
    () => [
      {
        id: "customer",
        accessorFn: (row) => row.full_name,
        header: () => <span>{t("COLUMN_CUSTOMER")}</span>,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col">
            <span className="truncate text-sm font-medium text-foreground">
              {row.original.full_name}
            </span>
            {row.original.phone && (
              <span
                dir="ltr"
                className="truncate font-mono text-[11px] text-muted-foreground"
              >
                {row.original.phone}
              </span>
            )}
          </div>
        ),
      },
      {
        id: "balance_due",
        accessorFn: (row) => row.balance_due,
        header: () => <span>{t("COLUMN_BALANCE_DUE")}</span>,
        cell: ({ row }) => {
          const balance = row.original.balance_due
          if (balance < 0) {
            return (
              <div className="inline-flex items-center gap-1.5">
                <span className="text-sm font-semibold text-emerald-600 tabular-nums dark:text-emerald-400">
                  {Math.abs(balance).toLocaleString(locale)}
                </span>
                <Badge
                  variant="outline"
                  className="rounded-full border-emerald-500/30 px-1.5 py-0 text-[10px] text-emerald-600 dark:text-emerald-400"
                >
                  {t("CREDIT_BALANCE")}
                </Badge>
              </div>
            )
          }
          if (balance === 0) {
            return (
              <span className="text-sm font-medium text-muted-foreground tabular-nums">
                0
              </span>
            )
          }
          return (
            <span className="text-sm font-semibold text-amber-600 tabular-nums dark:text-amber-400">
              {balance.toLocaleString(locale)}
            </span>
          )
        },
      },
      {
        id: "credit_limit",
        accessorFn: (row) => row.credit_limit,
        header: () => <span>{t("COLUMN_CREDIT_LIMIT")}</span>,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {row.original.credit_limit > 0
              ? row.original.credit_limit.toLocaleString(locale)
              : t("UNLIMITED")}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => (row.is_credit_blocked ? 1 : 0),
        header: () => <span>{t("COLUMN_STATUS")}</span>,
        cell: ({ row }) =>
          row.original.is_credit_blocked ? (
            <Badge
              variant="outline"
              className="gap-1 rounded-full border-destructive/30 text-xs text-destructive"
            >
              <ShieldAlertIcon className="size-3" />
              {t("BLOCKED")}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1 rounded-full border-emerald-500/30 text-xs text-emerald-600 dark:text-emerald-400"
            >
              <ShieldCheckIcon className="size-3" />
              {t("ACTIVE")}
            </Badge>
          ),
      },
      {
        id: "actions",
        header: () => null,
        cell: ({ row }) => (
          <div
            className="flex justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" className="size-7">
                  <MoreHorizontalIcon className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-44 text-xs">
                <DropdownMenuItem
                  onClick={() => setLedgerCustomer(row.original)}
                  className="cursor-pointer"
                >
                  <HistoryIcon className="me-2 size-3.5" />
                  {t("VIEW_LEDGER_ACTION")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={row.original.balance_due <= 0}
                  onClick={() => setPayingCustomer(row.original)}
                  className="cursor-pointer"
                >
                  <WalletIcon className="me-2 size-3.5" />
                  {t("RECORD_PAYMENT_ACTION")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [locale, t]
  )

  const table = useReactTable({
    data: filteredData,
    columns,
    state: { sorting, pagination },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getRowId: (row) => row.profile_id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <SearchIcon className="absolute inset-s-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPagination((p) => ({ ...p, pageIndex: 0 }))
            }}
            placeholder={t("SEARCH_PLACEHOLDER")}
            className="h-8 ps-8 pe-8 text-xs"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch("")
                setPagination((p) => ({ ...p, pageIndex: 0 }))
              }}
              className="absolute inset-e-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <XIcon className="size-3.5" />
            </button>
          )}
        </div>

        <div className="inline-flex h-8 rounded-full border border-input bg-background p-0.5">
          {(["all", "debtors", "credit", "blocked"] as const).map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => {
                setFilter(value)
                setPagination((p) => ({ ...p, pageIndex: 0 }))
              }}
              className={`rounded-full px-2.5 text-xs font-medium transition-colors ${
                filter === value
                  ? "bg-muted font-semibold text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {t(`FILTER_${value.toUpperCase()}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full overflow-hidden rounded-xl border border-border bg-card shadow-xs">
        <Table className="w-full">
          <TableHeader className="bg-muted/40">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <TableHead key={header.id} className="text-xs">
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
                  onClick={() => setLedgerCustomer(row.original)}
                  className="cursor-pointer hover:bg-muted/20"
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
                  className="h-24 text-center text-xs text-muted-foreground"
                >
                  {t("NO_DEBTORS_FOUND")}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex items-center justify-end gap-1.5">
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
      </div>

      <CustomerLedgerSheet
        key={ledgerCustomer?.profile_id ?? "ledger-sheet"}
        customer={ledgerCustomer}
        open={Boolean(ledgerCustomer)}
        onOpenChange={(open) => {
          if (!open) setLedgerCustomer(null)
        }}
      />

      <RecordCreditPaymentDialog
        open={Boolean(payingCustomer)}
        customer={payingCustomer}
        onOpenChange={(open) => {
          if (!open) setPayingCustomer(null)
        }}
        onRecorded={handlePaymentRecorded}
      />
    </div>
  )
}