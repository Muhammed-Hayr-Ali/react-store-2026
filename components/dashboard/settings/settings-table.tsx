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
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  Trash2Icon,
  UploadIcon,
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
import { useIsMobile } from "@/hooks/use-mobile"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { importStoreSettings } from "@/lib/actions/settings/mutations/update-settings"
import type { StoreSettingItem } from "@/lib/actions/settings/types"
import { cn } from "@/lib/utils"
import { DeleteSettingDialog } from "./delete-setting-dialog"
import { SettingForm } from "./setting-form"

type VisibilityFilter = "all" | "public" | "private"
const HIDEABLE_COLUMNS = ["group_name", "value_type"]

interface SettingsTableProps {
  initialItems: StoreSettingItem[]
  canManage: boolean
  canExport: boolean
  canImport: boolean
  header?: React.ReactNode
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<StoreSettingItem, unknown>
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

function formatCellValue(value: unknown): string {
  if (typeof value === "string") return value
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value)
  }
  return JSON.stringify(value)
}

export function SettingsTable({
  initialItems,
  canManage,
  canExport,
  canImport,
  header,
}: SettingsTableProps) {
  const t = useTranslations("SettingsManagement")
  const errorT = useTranslations("ActionErrors")
  const isMobile = useIsMobile()

  const [items, setItems] = React.useState<StoreSettingItem[]>(initialItems)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<VisibilityFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>({})
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingSetting, setEditingSetting] =
    React.useState<StoreSettingItem | null>(null)
  const [deletingSetting, setDeletingSetting] =
    React.useState<StoreSettingItem | null>(null)
  const [isImporting, startImportTransition] = React.useTransition()
  const fileInputRef = React.useRef<HTMLInputElement | null>(null)

  React.useEffect(() => {
    setColumnVisibility((current) => {
      const next: VisibilityState = { ...current }
      HIDEABLE_COLUMNS.forEach((col) => {
        next[col] = !isMobile
      })
      return next
    })
  }, [isMobile])

  const publicCount = React.useMemo(
    () => items.filter((item) => item.isPublic).length,
    [items]
  )
  const privateCount = items.length - publicCount

  const filteredItems = React.useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return items.filter((item) => {
      if (filter === "public" && !item.isPublic) return false
      if (filter === "private" && item.isPublic) return false
      if (!query) return true

      return [
        item.key,
        item.groupName,
        item.description,
        formatCellValue(item.value),
      ]
        .filter(Boolean)
        .some((val) => val!.toLocaleLowerCase().includes(query))
    })
  }, [items, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = () => {
    setFilter("all")
    setSearch("")
    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
  }

  const handleSaved = (saved: StoreSettingItem) => {
    setItems((current) => {
      const exists = current.some((item) => item.key === saved.key)
      return exists
        ? current.map((item) => (item.key === saved.key ? saved : item))
        : [...current, saved]
    })
  }

  const handleDeleted = (deleted: StoreSettingItem) => {
    setItems((current) => current.filter((item) => item.key !== deleted.key))
  }

  const handleExport = () => {
    const payload = items.map((item) => ({
      key: item.key,
      group_name: item.groupName,
      value: item.value,
      value_type: item.valueType,
      is_public: item.isPublic,
      description: item.description,
    }))
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `store-settings-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  const handleImportFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    startImportTransition(async () => {
      try {
        const text = await file.text()
        const parsed = JSON.parse(text)
        const result = await importStoreSettings(parsed)

        if (!result.success) {
          toast.error(errorT(getActionErrorKey(result.error)))
          return
        }

        toast.success(t("IMPORT_SUCCESS"))
        window.location.reload()
      } catch {
        toast.error(t("INVALID_JSON_FILE"))
      }
    })
  }

  const columns = React.useMemo<ColumnDef<StoreSettingItem>[]>(
    () => [
      {
        id: "key",
        accessorFn: (item) => item.key,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_KEY")} />
        ),
        enableHiding: false,
        cell: ({ row }) => (
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <span
              dir="ltr"
              className="truncate font-mono text-xs font-medium text-foreground"
            >
              {row.original.key}
            </span>
            {row.original.description ? (
              <span className="truncate text-[11px] text-muted-foreground">
                {row.original.description}
              </span>
            ) : null}
          </div>
        ),
      },
      {
        id: "group_name",
        accessorFn: (item) => item.groupName,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_GROUP")} />
        ),
        cell: ({ row }) => (
          <Badge
            variant="secondary"
            className="rounded-full bg-muted/70 px-2.5 py-0.5 font-mono text-[11px] font-normal"
          >
            {row.original.groupName}
          </Badge>
        ),
      },
      {
        id: "value_type",
        accessorFn: (item) => item.valueType,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_TYPE")} />
        ),
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.valueType}
          </span>
        ),
      },
      {
        id: "value",
        accessorFn: (item) => formatCellValue(item.value),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_VALUE")} />
        ),
        cell: ({ row }) => (
          <span
            dir="auto"
            className="block max-w-64 truncate font-mono text-xs text-foreground"
          >
            {formatCellValue(row.original.value)}
          </span>
        ),
      },
      {
        id: "visibility",
        accessorFn: (item) => (item.isPublic ? 1 : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_VISIBILITY")} />
        ),
        cell: ({ row }) => (
          <Badge
            variant="outline"
            className={cn(
              "gap-1.5 rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
              row.original.isPublic
                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
            )}
          >
            {row.original.isPublic ? (
              <CircleCheckIcon className="size-3.5 fill-emerald-500 text-background" />
            ) : (
              <CircleAlertIcon className="size-3.5 fill-amber-500 text-background" />
            )}
            <span>
              {row.original.isPublic ? t("PUBLIC_COUNT") : t("PRIVATE_COUNT")}
            </span>
          </Badge>
        ),
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          if (!canManage) return null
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
                    onClick={() => {
                      setEditingSetting(row.original)
                      setFormOpen(true)
                    }}
                    className="cursor-pointer rounded-xl"
                  >
                    <PencilIcon className="me-2 size-3.5" />
                    {t("EDIT_ACTION")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => setDeletingSetting(row.original)}
                    className="cursor-pointer rounded-xl text-destructive focus:text-destructive"
                  >
                    <Trash2Icon className="me-2 size-3.5" />
                    {t("DELETE_ACTION")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [canManage, t]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredItems,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (item) => item.key,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const columnLabels: Record<string, string> = {
    group_name: t("COLUMN_GROUP"),
    value_type: t("COLUMN_TYPE"),
    value: t("COLUMN_VALUE"),
    visibility: t("COLUMN_VISIBILITY"),
  }

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <input
        ref={fileInputRef}
        type="file"
        accept="application/json"
        className="hidden"
        onChange={handleImportFile}
      />

      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex flex-nowrap items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPagination((prev) => ({ ...prev, pageIndex: 0 }))
              }}
              placeholder={t("SEARCH_PLACEHOLDER")}
              className="h-9 w-full rounded-full border-0 bg-muted/60 ps-9 pe-9 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch("")
                  setPagination((prev) => ({ ...prev, pageIndex: 0 }))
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
                  {(["all", "public", "private"] as const).map((value) => (
                    <DropdownMenuItem
                      key={value}
                      onClick={() => setFilter(value)}
                      className="flex cursor-pointer items-center justify-between rounded-xl"
                    >
                      <span>
                        {value === "all"
                          ? t("FILTER_ALL")
                          : value === "public"
                            ? t("PUBLIC_COUNT")
                            : t("PRIVATE_COUNT")}
                      </span>
                      <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px]"
                      >
                        {value === "all"
                          ? items.length
                          : value === "public"
                            ? publicCount
                            : privateCount}
                      </Badge>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {(["all", "public", "private"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => {
                    setFilter(value)
                    setPagination((prev) => ({ ...prev, pageIndex: 0 }))
                  }}
                  className={cn(
                    "inline-flex h-full cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition-colors",
                    filter === value
                      ? "bg-foreground font-semibold text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {value === "all"
                    ? t("FILTER_ALL")
                    : value === "public"
                      ? t("PUBLIC_COUNT")
                      : t("PRIVATE_COUNT")}
                  <span
                    className={cn(
                      "ms-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      filter === value
                        ? "bg-background/20 text-background"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {value === "all"
                      ? items.length
                      : value === "public"
                        ? publicCount
                        : privateCount}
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
                      onCheckedChange={(visible) =>
                        col.toggleVisibility(Boolean(visible))
                      }
                      className="rounded-xl"
                    >
                      {columnLabels[col.id] ?? col.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {canExport && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleExport}
                className="h-9 gap-1.5 rounded-full bg-muted/60 px-3.5 text-xs hover:bg-muted"
              >
                <DownloadIcon className="size-3.5" />
                <span className="hidden sm:inline">{t("EXPORT_JSON")}</span>
              </Button>
            )}

            {canImport && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isImporting}
                onClick={() => fileInputRef.current?.click()}
                className="h-9 gap-1.5 rounded-full bg-muted/60 px-3.5 text-xs hover:bg-muted"
              >
                <UploadIcon className="size-3.5" />
                <span className="hidden sm:inline">{t("IMPORT_JSON")}</span>
              </Button>
            )}

            {canManage && (
              <SettingForm
                open={formOpen}
                setting={editingSetting}
                onOpenChange={setFormOpen}
                onSaved={handleSaved}
                trigger={
                  <Button
                    type="button"
                    onClick={() => setEditingSetting(null)}
                    size="sm"
                    className="size-9 shrink-0 gap-1.5 rounded-full p-0 text-xs shadow-none sm:w-auto sm:px-4"
                  >
                    <PlusIcon className="size-3.5" />
                    <span className="sr-only sm:not-sr-only">
                      {t("CREATE_SETTING")}
                    </span>
                  </Button>
                }
              />
            )}

            <DeleteSettingDialog
              setting={deletingSetting}
              open={Boolean(deletingSetting)}
              onOpenChange={(open) => {
                if (!open) setDeletingSetting(null)
              }}
              onDeleted={handleDeleted}
            />
          </div>
        </div>

        <div className="overflow-x-auto [overflow-anchor:none]">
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
                    onClick={() => {
                      if (!canManage) return
                      setEditingSetting(row.original)
                      setFormOpen(true)
                    }}
                    className={
                      canManage
                        ? "cursor-pointer transition-colors hover:bg-muted/35"
                        : ""
                    }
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
                    {t("NO_SETTINGS_FOUND")}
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
            htmlFor="settings-rows-per-page"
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
              id="settings-rows-per-page"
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