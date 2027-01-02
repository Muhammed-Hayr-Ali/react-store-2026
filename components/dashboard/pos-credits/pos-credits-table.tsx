"use client"

/**
 * @file components/dashboard/pos-credits/pos-credits-table.tsx
 * @role Client data table for managing customer credit balances in the admin dashboard.
 */

import * as React from "react"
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
  Columns3Icon,
  FilterIcon,
  HistoryIcon,
  MoreHorizontalIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
  SlidersHorizontalIcon,
  UserIcon,
  WalletIcon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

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
import { useIsMobile } from "@/hooks/use-mobile"
import {
  togglePosCreditBlock,
  type PosCreditCustomerRow,
  type RecordCreditPaymentPayload,
} from "@/lib/actions/pos-credits"
import { cn } from "@/lib/utils"
import { CustomerLedgerDialog } from "./customer-ledger-dialog"
import { RecordCreditPaymentDialog } from "./record-credit-payment-dialog"
import { SetCreditLimitDialog } from "./set-credit-limit-dialog"
import { CreditUsageBar } from "./credit-usage-bar"
import { StorageImage } from "@/components/shared/storage-image"

type CreditFilter = "all" | "debtors" | "credit" | "blocked"
const HIDEABLE_COLUMNS = ["credit_limit", "status"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function computeCreditMetrics(
  balanceDue: number,
  creditLimit: number,
  isCreditBlocked: boolean
) {
  const safeLimit = Math.max(0, creditLimit)
  const canBorrow = safeLimit > 0 && !isCreditBlocked
  const availableCredit = canBorrow
    ? Math.max(0, safeLimit - Math.max(0, balanceDue))
    : 0
  const isOverLimit =
    (safeLimit > 0 && balanceDue > safeLimit) ||
    (safeLimit === 0 && balanceDue > 0)

  return { availableCredit, isOverLimit }
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<PosCreditCustomerRow, unknown>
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

interface PosCreditsTableProps {
  initialCustomers: PosCreditCustomerRow[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function PosCreditsTable({
  initialCustomers,
  initialIsMobile = false,
  header,
}: PosCreditsTableProps) {
  const router = useRouter()
  const locale = useLocale()
  const tError = useTranslations("ActionErrors")
  const t = useTranslations("PosCreditsManagement")

  const isMobile = useIsMobile()

  const [customers, setCustomers] =
    React.useState<PosCreditCustomerRow[]>(initialCustomers)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<CreditFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([
    { id: "balance_due", desc: true },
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
  const [payingCustomer, setPayingCustomer] =
    React.useState<PosCreditCustomerRow | null>(null)
  const [ledgerCustomer, setLedgerCustomer] =
    React.useState<PosCreditCustomerRow | null>(null)
  const [limitCustomer, setLimitCustomer] =
    React.useState<PosCreditCustomerRow | null>(null)
  const [togglingProfileId, setTogglingProfileId] = React.useState<
    string | null
  >(null)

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
  }, [customers])

  React.useEffect(() => {
    setCustomers(initialCustomers)
  }, [initialCustomers])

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
    let debtors = 0
    let credit = 0
    let blocked = 0
    for (const row of customers) {
      if (row.balance_due > 0) debtors += 1
      if (row.balance_due < 0) credit += 1
      if (row.is_credit_blocked) blocked += 1
    }
    return { all: customers.length, debtors, credit, blocked }
  }, [customers])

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

  const totals = React.useMemo(() => {
    let outstanding = 0
    let credit = 0
    for (const row of customers) {
      if (row.balance_due > 0) outstanding += row.balance_due
      else credit += Math.abs(row.balance_due)
    }
    return { outstanding, credit }
  }, [customers])

  const summaryItems = [
    {
      label: t("TOTAL_OUTSTANDING"),
      value: `${totals.outstanding.toLocaleString(locale)} SYP`,
      className: "text-amber-600 dark:text-amber-400",
    },
    {
      label: t("TOTAL_CUSTOMER_CREDIT"),
      value: `${totals.credit.toLocaleString(locale)} SYP`,
      className: "text-emerald-600 dark:text-emerald-400",
    },
    {
      label: t("FILTER_DEBTORS"),
      value: counts.debtors.toLocaleString(locale),
      className: "text-foreground",
    },
  ]

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const handlePaymentRecorded = React.useCallback(
    (payload: RecordCreditPaymentPayload) => {
      captureScrollPosition()
      setCustomers((current) =>
        current.map((row) => {
          if (row.profile_id !== payload.profileId) return row
          const nextBalance = Number(payload.remainingBalance)
          const metrics = computeCreditMetrics(
            nextBalance,
            row.credit_limit,
            row.is_credit_blocked
          )
          return {
            ...row,
            balance_due: nextBalance,
            available_credit: metrics.availableCredit,
            is_over_limit: metrics.isOverLimit,
            last_activity_at: new Date().toISOString(),
          }
        })
      )
      router.refresh()
    },
    [captureScrollPosition, router]
  )

  const handleLimitSaved = React.useCallback(
    (profileId: string, creditLimit: number) => {
      captureScrollPosition()
      setCustomers((current) =>
        current.map((row) => {
          if (row.profile_id !== profileId) return row
          const safeLimit = Math.max(0, creditLimit)
          const metrics = computeCreditMetrics(
            row.balance_due,
            safeLimit,
            row.is_credit_blocked
          )
          return {
            ...row,
            credit_limit: safeLimit,
            available_credit: metrics.availableCredit,
            is_over_limit: metrics.isOverLimit,
          }
        })
      )
      router.refresh()
    },
    [captureScrollPosition, router]
  )

  const handleToggleBlock = React.useCallback(
    async (customer: PosCreditCustomerRow) => {
      const nextBlocked = !customer.is_credit_blocked
      setTogglingProfileId(customer.profile_id)
      captureScrollPosition()

      try {
        const result = await togglePosCreditBlock({
          profileId: customer.profile_id,
          isCreditBlocked: nextBlocked,
        })

        if (!result.success) {
          toast.error(tError(result.error))
          return
        }

        setCustomers((current) =>
          current.map((row) => {
            if (row.profile_id !== customer.profile_id) return row
            const blocked = result.data.isCreditBlocked
            const metrics = computeCreditMetrics(
              row.balance_due,
              row.credit_limit,
              blocked
            )
            return {
              ...row,
              is_credit_blocked: blocked,
              available_credit: metrics.availableCredit,
            }
          })
        )
        toast.success(
          result.data.isCreditBlocked
            ? t("CREDIT_BLOCKED_SUCCESS")
            : t("CREDIT_UNBLOCKED_SUCCESS")
        )
        router.refresh()
      } finally {
        setTogglingProfileId(null)
      }
    },
    [captureScrollPosition, router, t, tError]
  )

  const columns = React.useMemo<ColumnDef<PosCreditCustomerRow>[]>(
    () => [
      {
        id: "customer",
        accessorFn: (row) => row.full_name,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CUSTOMER")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const data = row.original
          const imageUrl = data.avatar
          const fullName = data.full_name
          const phone = data.phone ?? ""

          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70">
                {imageUrl ? (
                  <StorageImage
                    src={imageUrl}
                    bucket="avatars"
                    alt={fullName}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-4 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span className="truncate text-sm font-medium text-foreground">
                  {fullName}
                </span>
                <span
                  dir="ltr"
                  className="truncate text-xs font-normal text-muted-foreground"
                >
                  {phone}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "balance_due",
        accessorFn: (row) => row.balance_due,
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={`${t("COLUMN_BALANCE_DUE")} (SYP)`}
          />
        ),
        enableHiding: false,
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
                  className="rounded-full border-transparent bg-emerald-500/12 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400"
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
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CREDIT_LIMIT")} />
        ),
        cell: ({ row }) => (
          <div className="flex w-32 flex-col gap-1">
            <span className="text-xs text-muted-foreground tabular-nums">
              {row.original.credit_limit.toLocaleString(locale)}
            </span>
            <CreditUsageBar
              balance={row.original.balance_due}
              limit={row.original.credit_limit}
            />
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (row) => (row.is_credit_blocked ? 1 : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) =>
          row.original.is_credit_blocked ? (
            <Badge
              variant="outline"
              className="gap-1.5 truncate rounded-full border-transparent bg-destructive/12 px-2.5 py-1 text-[11px] leading-none font-medium text-destructive"
            >
              <ShieldAlertIcon className="size-3.5 fill-destructive text-background" />
              {t("BLOCKED")}
            </Badge>
          ) : (
            <Badge
              variant="outline"
              className="gap-1.5 truncate rounded-full border-transparent bg-emerald-500/12 px-2.5 py-1 text-[11px] leading-none font-medium text-emerald-700 dark:text-emerald-400"
            >
              <ShieldCheckIcon className="size-3.5 fill-emerald-500 text-background" />
              {t("ACTIVE")}
            </Badge>
          ),
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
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
                  aria-label={t("ACTIONS_LABEL")}
                >
                  <MoreHorizontalIcon className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-44 rounded-2xl text-xs"
              >
                <DropdownMenuItem
                  onClick={() => setLedgerCustomer(row.original)}
                  className="cursor-pointer rounded-xl"
                >
                  <HistoryIcon className="me-2 size-3.5" />
                  {t("VIEW_LEDGER_ACTION")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setPayingCustomer(row.original)}
                  className="cursor-pointer rounded-xl"
                >
                  <WalletIcon className="me-2 size-3.5" />
                  {t("RECORD_PAYMENT_ACTION")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setLimitCustomer(row.original)}
                  className="cursor-pointer rounded-xl"
                >
                  <SlidersHorizontalIcon className="me-2 size-3.5" />
                  {t("SET_CREDIT_LIMIT_ACTION")}
                </DropdownMenuItem>
                <DropdownMenuItem
                  disabled={togglingProfileId === row.original.profile_id}
                  onClick={() => void handleToggleBlock(row.original)}
                  className="cursor-pointer rounded-xl"
                >
                  {row.original.is_credit_blocked ? (
                    <>
                      <ShieldCheckIcon className="me-2 size-3.5 text-emerald-600 dark:text-emerald-400" />
                      {t("UNBLOCK_CREDIT_ACTION")}
                    </>
                  ) : (
                    <>
                      <ShieldAlertIcon className="me-2 size-3.5 text-destructive" />
                      {t("BLOCK_CREDIT_ACTION")}
                    </>
                  )}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [handleToggleBlock, locale, t, togglingProfileId]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredData,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (row) => row.profile_id,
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
    credit_limit: t("COLUMN_CREDIT_LIMIT"),
    status: t("COLUMN_STATUS"),
  }

  const filterTabs: { key: CreditFilter; label: string; count: number }[] = [
    { key: "all", label: t("FILTER_ALL"), count: counts.all },
    { key: "debtors", label: t("FILTER_DEBTORS"), count: counts.debtors },
    { key: "credit", label: t("FILTER_CREDIT"), count: counts.credit },
    { key: "blocked", label: t("FILTER_BLOCKED"), count: counts.blocked },
  ]

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {summaryItems.map((item) => (
          <div
            key={item.label}
            className="rounded-3xl bg-background px-4 py-3.5 last:col-span-2 sm:last:col-span-1"
          >
            <p className="text-[11px] text-muted-foreground">{item.label}</p>
            <p
              className={cn(
                "mt-0.5 text-base font-semibold tabular-nums sm:text-lg",
                item.className
              )}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex flex-nowrap items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPagination((p) => ({ ...p, pageIndex: 0 }))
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
                  setPagination((p) => ({ ...p, pageIndex: 0 }))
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

            <div className="shrink-0 lg:hidden">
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
                        setPagination((p) => ({ ...p, pageIndex: 0 }))
                      }}
                      className={cn(
                        "flex cursor-pointer items-center justify-between rounded-xl",
                        filter === tab.key && "bg-muted font-semibold"
                      )}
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

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 lg:inline-flex">
              {filterTabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setFilter(tab.key)
                    setPagination((p) => ({ ...p, pageIndex: 0 }))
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
                    onClick={() => setLedgerCustomer(row.original)}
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
                    <div className="flex flex-col items-center gap-2">
                      <UserIcon className="size-5 opacity-60" />
                      <p>
                        {customers.length === 0
                          ? t("NO_DEBTORS_FOUND")
                          : t("NO_CUSTOMERS_MATCH")}
                      </p>
                      {hasActiveFilters && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={resetFilters}
                          className="h-8 gap-1 rounded-full bg-muted/60 px-3 text-xs hover:bg-muted"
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

      <div className="flex w-full flex-nowrap items-center justify-between gap-2 rounded-3xl bg-background px-4 py-2.5">
        <div className="flex min-w-0 shrink items-center gap-1.5 text-[11px] text-muted-foreground sm:gap-2 sm:text-xs">
          <Label
            htmlFor="pos-credits-rows-per-page"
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
              id="pos-credits-rows-per-page"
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

      <CustomerLedgerDialog
        key={ledgerCustomer?.profile_id ?? "ledger-dialog"}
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

      <SetCreditLimitDialog
        open={Boolean(limitCustomer)}
        customer={limitCustomer}
        onOpenChange={(open) => {
          if (!open) setLimitCustomer(null)
        }}
        onSaved={handleLimitSaved}
      />
    </div>
  )
}