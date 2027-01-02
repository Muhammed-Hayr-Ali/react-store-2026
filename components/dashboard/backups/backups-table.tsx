"use client"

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
import { useTranslations } from "next-intl"
import { toast } from "sonner"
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
  Columns3Icon,
  DownloadIcon,
  FilterIcon,
  RotateCcwIcon,
  SearchIcon,
  TableIcon,
  UploadIcon,
  XIcon,
} from "lucide-react"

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
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import type { BackupTableName } from "@/lib/backup/schema"
import {
  BackupRestoreDialog,
  type BackupPreviewPayload,
} from "./backup-restore-dialog"
import { RestoreConfirmDialog } from "./restore-confirm-dialog"
import { BackupExportDialog } from "./backup-export-dialog"

export type BackupTableGroup = "auth" | "catalog" | "sales" | "support"

export interface BackupTableRow {
  table: BackupTableName
  group: BackupTableGroup
  sortOrder: number
  rowsInBundle: number
  metaCount: number
  countMismatch: boolean
  status: "ready" | "previewed" | "restored"
}

type GroupFilter = "all" | BackupTableGroup
const GROUP_FILTERS: readonly GroupFilter[] = [
  "all",
  "catalog",
  "sales",
  "support",
  "auth",
]
const HIDEABLE_COLUMNS = ["group"]

interface GroupColorStyle {
  boxClass: string
  badgeClass: string
}

const DEFAULT_GROUP_COLOR: GroupColorStyle = {
  boxClass: "bg-slate-600",
  badgeClass: "bg-muted/70 text-muted-foreground",
}

const BACKUP_GROUP_COLOR_MAP: Record<BackupTableGroup, GroupColorStyle> = {
  catalog: {
    boxClass: "bg-emerald-600",
    badgeClass:
      "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  sales: {
    boxClass: "bg-blue-600",
    badgeClass: "bg-blue-500/12 text-blue-700 dark:text-blue-400",
  },
  support: {
    boxClass: "bg-violet-600",
    badgeClass: "bg-violet-500/12 text-violet-700 dark:text-violet-400",
  },
  auth: {
    boxClass: "bg-rose-600",
    badgeClass: "bg-rose-500/12 text-rose-700 dark:text-rose-400",
  },
}

function getBackupGroupColorStyle(group: BackupTableGroup): GroupColorStyle {
  return BACKUP_GROUP_COLOR_MAP[group] ?? DEFAULT_GROUP_COLOR
}

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<BackupTableRow, unknown>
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

export function BackupsTable({
  initialRows,
  header,
}: {
  initialRows: BackupTableRow[]
  header?: React.ReactNode
}) {
  const t = useTranslations("BackupsManagement")
  const isMobile = useIsMobile()
  const [exportOpen, setExportOpen] = React.useState(false)
  const [rows, setRows] = React.useState<BackupTableRow[]>(initialRows)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<GroupFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 15,
  })

  const [isExporting, setIsExporting] = React.useState(false)
  const [restoreOpen, setRestoreOpen] = React.useState(false)
  const [confirmOpen, setConfirmOpen] = React.useState(false)
  const [restoreMode, setRestoreMode] = React.useState<"upsert" | "replace">(
    "upsert"
  )
  const [passphrase, setPassphrase] = React.useState("")
  const [loadedBundle, setLoadedBundle] = React.useState<unknown>(null)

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
  }, [rows])

  React.useEffect(() => {
    setColumnVisibility((current) => {
      const next: VisibilityState = { ...current }
      HIDEABLE_COLUMNS.forEach((col) => {
        next[col] = !isMobile
      })
      return next
    })
  }, [isMobile])

  const filteredRows = React.useMemo(() => {
    const query = search.trim().toLowerCase()
    return rows.filter((row) => {
      if (filter !== "all" && row.group !== filter) return false
      if (!query) return true
      return row.table.toLowerCase().includes(query)
    })
  }, [rows, filter, search])

  const handleExport = async () => {
    setIsExporting(true)
    try {
      const response = await fetch("/api/v1/backup/export", {
        method: "GET",
        cache: "no-store",
      })
      if (!response.ok) {
        const err = await response.json().catch(() => ({}))
        throw new Error(err.error || "EXPORT_FAILED")
      }

      const blob = await response.blob()
      const disposition = response.headers.get("Content-Disposition") ?? ""
      const filename =
        /filename="([^"]+)"/.exec(disposition)?.[1] ?? "marketna-backup.enc"

      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = filename
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)
      toast.success(t("EXPORT_SUCCESS"))
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : t("EXPORT_ERROR")
      )
    } finally {
      setIsExporting(false)
    }
  }

  const handleBundlePreviewed = React.useCallback(
    (payload: unknown, preview: BackupPreviewPayload) => {
      captureScrollPosition()
      setLoadedBundle(payload)
      const map = new Map(preview.tables.map((item) => [item.table, item]))
      setRows((current) =>
        current.map((row) => {
          const item = map.get(row.table)
          if (!item) return row
          return {
            ...row,
            rowsInBundle: item.rows_in_bundle,
            metaCount: item.meta_count,
            countMismatch: item.count_mismatch,
            status: "previewed",
          }
        })
      )
    },
    [captureScrollPosition]
  )

  const handleRestored = React.useCallback(() => {
    captureScrollPosition()
    setRows((current) =>
      current.map((row) =>
        row.status === "previewed" ? { ...row, status: "restored" } : row
      )
    )
    setPassphrase("")
    setLoadedBundle(null)
  }, [captureScrollPosition])

  const columns = React.useMemo<ColumnDef<BackupTableRow>[]>(
    () => [
      {
        id: "table",
        accessorFn: (row) => row.table,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_TABLE")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const colorStyle = getBackupGroupColorStyle(row.original.group)
          return (
            <div className="flex items-center gap-2.5">
              <span
                className={cn(
                  "relative flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full",
                  colorStyle.boxClass
                )}
              >
                <TableIcon className="size-3.5 text-white" />
              </span>
              <div className="flex flex-col gap-0.5">
                <span className="font-mono text-xs font-medium text-foreground">
                  {row.original.table}
                </span>
                <span className="text-[11px] text-muted-foreground">
                  #{row.original.sortOrder}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "group",
        accessorFn: (row) => row.group,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_GROUP")} />
        ),
        cell: ({ row }) => {
          const colorStyle = getBackupGroupColorStyle(row.original.group)
          return (
            <Badge
              variant="outline"
              className={cn(
                "rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium capitalize",
                colorStyle.badgeClass
              )}
            >
              {t(`GROUP_${row.original.group.toUpperCase()}`)}
            </Badge>
          )
        },
      },
      {
        id: "rowsInBundle",
        accessorFn: (row) => row.rowsInBundle,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_ROWS")} />
        ),
        cell: ({ row }) => {
          const { rowsInBundle, metaCount, status } = row.original
          return (
            <div className="flex flex-col">
              <span className="text-xs font-medium text-foreground tabular-nums">
                {rowsInBundle}
              </span>
              {status !== "ready" && (
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  meta: {metaCount}
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: "status",
        accessorFn: (row) => row.status,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const { status, countMismatch } = row.original
          const isOk = !countMismatch && status !== "previewed"
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                countMismatch
                  ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                  : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
              )}
            >
              {countMismatch ? (
                <CircleAlertIcon className="size-3.5 fill-amber-500 text-background" />
              ) : (
                <CircleCheckIcon className="size-3.5 fill-emerald-500 text-background" />
              )}
              <span>
                {countMismatch
                  ? t("STATUS_MISMATCH")
                  : isOk
                    ? t(`STATUS_${status.toUpperCase()}`)
                    : t("STATUS_PREVIEWED")}
              </span>
            </Badge>
          )
        },
      },
    ],
    [t]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredRows,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (row) => row.table,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())
  const columnLabels: Record<string, string> = {
    table: t("COLUMN_TABLE"),
    group: t("COLUMN_GROUP"),
    rowsInBundle: t("COLUMN_ROWS"),
    status: t("COLUMN_STATUS"),
  }

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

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
              className="h-9 w-full rounded-full border-0 bg-muted/60 ps-9 pe-9 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("")
                  setPagination((p) => ({ ...p, pageIndex: 0 }))
                }}
                aria-label={t("FILTER_ALL")}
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
                onClick={() => {
                  setFilter("all")
                  setSearch("")
                  setPagination((p) => ({ ...p, pageIndex: 0 }))
                }}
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
                  >
                    <FilterIcon className="size-3.5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-40 rounded-2xl text-xs"
                >
                  {GROUP_FILTERS.map((g) => (
                    <DropdownMenuItem
                      key={g}
                      onClick={() => {
                        setFilter(g)
                        setPagination((p) => ({ ...p, pageIndex: 0 }))
                      }}
                      className="cursor-pointer rounded-xl"
                    >
                      {t(`FILTER_${g.toUpperCase()}`)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {GROUP_FILTERS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => {
                    setFilter(g)
                    setPagination((p) => ({ ...p, pageIndex: 0 }))
                  }}
                  className={cn(
                    "inline-flex h-full cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition-colors",
                    filter === g
                      ? "bg-foreground font-semibold text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {t(`FILTER_${g.toUpperCase()}`)}
                </button>
              ))}
            </div>

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="size-9 shrink-0 rounded-full border-0 bg-muted/60 shadow-none hover:bg-muted"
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
                  .filter((col) => col.getCanHide())
                  .map((col) => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      checked={col.getIsVisible()}
                      onCheckedChange={(v) => col.toggleVisibility(Boolean(v))}
                      className="rounded-xl"
                    >
                      {columnLabels[col.id] ?? col.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <BackupExportDialog
              open={exportOpen}
              onOpenChange={setExportOpen}
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 gap-1.5 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none hover:bg-muted"
                  disabled={isExporting}
                  onClick={() => void handleExport()}
                >
                  <DownloadIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t("EXPORT_BUTTON")}</span>
                </Button>
              }
            />

            <BackupRestoreDialog
              open={restoreOpen}
              onOpenChange={setRestoreOpen}
              mode={restoreMode}
              onModeChange={setRestoreMode}
              passphrase={passphrase}
              onPassphraseChange={setPassphrase}
              onBundlePreviewed={handleBundlePreviewed}
              onRequestConfirmRestore={() => setConfirmOpen(true)}
              trigger={
                <Button
                  type="button"
                  size="sm"
                  className="h-9 gap-1.5 rounded-full px-4 text-xs shadow-none"
                >
                  <UploadIcon className="size-3.5" />
                  <span className="hidden sm:inline">{t("RESTORE_BUTTON")}</span>
                </Button>
              }
            />
          </div>
        </div>

        <div
          ref={tableScrollRef}
          className="overflow-x-auto [overflow-anchor:none]"
        >
          <Table className="w-full border-separate border-spacing-0">
            <TableHeader>
              {table.getHeaderGroups().map((hg) => (
                <TableRow key={hg.id} className="hover:bg-transparent">
                  {hg.headers.map((header) => (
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
                    {t("NO_TABLES_MATCH")}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex w-full flex-nowrap items-center justify-between gap-2 rounded-3xl bg-background px-4 py-2.5">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Label htmlFor="backup-rows-per-page" className="max-sm:sr-only">
            {t("ROWS_PER_PAGE")}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger
              id="backup-rows-per-page"
              className="h-8 w-18 rounded-full border-0 bg-muted/60 text-xs shadow-none"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent side="top" className="rounded-2xl text-xs">
              <SelectGroup>
                {[10, 15, 20, 30].map((size) => (
                  <SelectItem
                    key={size}
                    value={`${size}`}
                    className="rounded-xl text-xs"
                  >
                    {size}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
          <span className="tabular-nums">
            {t("PAGE_COUNTER", {
              page: table.getState().pagination.pageIndex + 1,
              total: table.getPageCount() || 1,
            })}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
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

      <RestoreConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        bundle={loadedBundle}
        mode={restoreMode}
        passphrase={passphrase}
        onRestored={handleRestored}
      />
    </div>
  )
}