"use client"

/**
 * @file components/dashboard/brands/brands-table.tsx
 * @role Client data table for managing store brands in the admin dashboard.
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
  Columns3Icon,
  FilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  TagsIcon,
  Trash2Icon,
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
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import type { BrandRecord } from "@/lib/actions/brands/types"
import { BrandFormSheet } from "./brand-form"
import { DeleteBrandDialog } from "./delete-brand-dialog"

type BrandFilter = "all" | "active" | "inactive"
const HIDEABLE_COLUMNS = ["sort_order"]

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
  column: Column<BrandRecord, unknown>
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

interface BrandsTableProps {
  initialBrands: BrandRecord[]
  brandImages: string[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

interface BrandRowActionsProps {
  brand: BrandRecord
  onEdit: (brand: BrandRecord) => void
  onDelete: (brand: BrandRecord) => void
}

function BrandRowActions({ brand, onEdit, onDelete }: BrandRowActionsProps) {
  const t = useTranslations("BrandsManagement")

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
            className="size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
            aria-label={t("ACTIONS_LABEL")}
          >
            <MoreHorizontalIcon className="size-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40 rounded-2xl text-xs">
          <DropdownMenuItem
            onClick={() => onEdit(brand)}
            className="cursor-pointer rounded-xl"
          >
            <PencilIcon className="me-2 size-3.5" />
            {t("EDIT_ACTION")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => onDelete(brand)}
            className="cursor-pointer rounded-xl text-destructive focus:bg-destructive/10 focus:text-destructive"
          >
            <Trash2Icon className="me-2 size-3.5" />
            {t("DELETE_ACTION")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function BrandsTable({
  initialBrands,
  brandImages,
  initialIsMobile = false,
  header,
}: BrandsTableProps) {
  const locale = useLocale()
  const t = useTranslations("BrandsManagement")
  const isMobile = useIsMobile()
  const [brands, setBrands] = React.useState<BrandRecord[]>(initialBrands)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<BrandFilter>("all")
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
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingBrand, setEditingBrand] = React.useState<BrandRecord | null>(
    null
  )
  const [deletingBrand, setDeletingBrand] = React.useState<BrandRecord | null>(
    null
  )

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
  }, [brands])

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

  const activeCount = React.useMemo(
    () => brands.filter((brand) => brand.is_active === true).length,
    [brands]
  )
  const inactiveCount = brands.length - activeCount

  const tableData = React.useMemo(() => {
    const query = search.trim().toLocaleLowerCase()

    const filtered = brands.filter((brand) => {
      const isActive = brand.is_active === true
      if (filter === "active" && !isActive) return false
      if (filter === "inactive" && isActive) return false
      if (!query) return true

      return [brand.name, brand.name_ar, brand.slug]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(query))
    })

    return filtered.sort(
      (left, right) =>
        (left.sort_order ?? 0) - (right.sort_order ?? 0) ||
        left.name.localeCompare(right.name)
    )
  }, [brands, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const handleSaved = (savedBrand: BrandRecord) => {
    captureScrollPosition()
    setBrands((current) => {
      const exists = current.some((brand) => brand.id === savedBrand.id)
      return exists
        ? current.map((brand) =>
            brand.id === savedBrand.id ? savedBrand : brand
          )
        : [...current, savedBrand]
    })
  }

  const handleDeleted = (deletedBrand: BrandRecord) => {
    captureScrollPosition()
    setBrands((current) =>
      current.filter((item) => item.id !== deletedBrand.id)
    )
  }

  const openEditBrand = React.useCallback((brand: BrandRecord) => {
    setEditingBrand(brand)
    setFormOpen(true)
  }, [])

  const columns = React.useMemo<ColumnDef<BrandRecord>[]>(
    () => [
      {
        id: "name",
        accessorFn: (brand) =>
          locale === "ar" ? brand.name_ar || brand.name : brand.name,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_BRAND")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const brand = row.original

          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70">
                {brand.image_url ? (
                  <StorageImage
                    src={brand.image_url}
                    bucket="public"
                    alt={brand.image_alt || brand.name}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <TagsIcon className="size-4 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  className="truncate text-sm font-medium text-foreground"
                >
                  {locale === "ar" ? brand.name_ar || brand.name : brand.name}
                </span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  /{brand.slug}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "sort_order",
        accessorFn: (brand) => brand.sort_order ?? 0,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_SORT_ORDER")} />
        ),
        cell: ({ row }) => (
          <span className="inline-flex h-6 min-w-7 items-center justify-center rounded-full bg-muted/60 px-2 text-xs font-medium text-muted-foreground tabular-nums">
            {row.original.sort_order ?? 0}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (brand) => (brand.is_active === true ? 1 : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const isActive = row.original.is_active === true
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                isActive
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                  : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
              )}
            >
              {isActive ? (
                <CircleCheckIcon className="size-3.5 fill-emerald-500 text-background" />
              ) : (
                <CircleAlertIcon className="size-3.5 fill-amber-500 text-background" />
              )}
              <span>{isActive ? t("ACTIVE") : t("INACTIVE")}</span>
            </Badge>
          )
        },
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <BrandRowActions
            brand={row.original}
            onEdit={openEditBrand}
            onDelete={setDeletingBrand}
          />
        ),
      },
    ],
    [locale, t, openEditBrand]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: tableData,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (brand) => brand.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selectFilter = (nextFilter: BrandFilter) => {
    setFilter(nextFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const prepareCreateForm = () => {
    setEditingBrand(null)
  }

  const noBrands = brands.length === 0
  const columnLabels: Record<string, string> = {
    sort_order: t("COLUMN_SORT_ORDER"),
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
              onChange={(event) => {
                setSearch(event.target.value)
                setPagination((current) => ({ ...current, pageIndex: 0 }))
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
                  setPagination((current) => ({ ...current, pageIndex: 0 }))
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

            <div className="shrink-0 sm:hidden">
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
                  {(["all", "active", "inactive"] as const).map((value) => (
                    <DropdownMenuItem
                      key={value}
                      onClick={() => selectFilter(value)}
                      className="flex cursor-pointer items-center justify-between rounded-xl"
                    >
                      <span>
                        {value === "all"
                          ? t("FILTER_ALL")
                          : value === "active"
                            ? t("FILTER_ACTIVE")
                            : t("FILTER_INACTIVE")}
                      </span>
                      <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px]"
                      >
                        {value === "all"
                          ? brands.length
                          : value === "active"
                            ? activeCount
                            : inactiveCount}
                      </Badge>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {(["all", "active", "inactive"] as const).map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => selectFilter(value)}
                  aria-pressed={filter === value}
                  className={cn(
                    "inline-flex h-full cursor-pointer items-center justify-center rounded-full px-3 text-xs font-medium transition-colors",
                    filter === value
                      ? "bg-foreground font-semibold text-background"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {value === "all"
                    ? t("FILTER_ALL")
                    : value === "active"
                      ? t("FILTER_ACTIVE")
                      : t("FILTER_INACTIVE")}

                  <span
                    className={cn(
                      "ms-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      filter === value
                        ? "bg-background/20 text-background"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {value === "all"
                      ? brands.length
                      : value === "active"
                        ? activeCount
                        : inactiveCount}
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

            <BrandFormSheet
              open={formOpen}
              brand={editingBrand}
              brandImages={brandImages}
              trigger={
                <Button
                  type="button"
                  onClick={prepareCreateForm}
                  size="sm"
                  className="size-9 shrink-0 gap-1.5 rounded-full p-0 text-xs shadow-none sm:w-auto sm:px-4"
                  title={t("CREATE_BRAND")}
                >
                  <PlusIcon className="size-3.5" />
                  <span className="sr-only sm:not-sr-only">
                    {t("CREATE_BRAND")}
                  </span>
                </Button>
              }
              onOpenChange={setFormOpen}
              onSaved={handleSaved}
            />

            <DeleteBrandDialog
              brand={deletingBrand}
              open={Boolean(deletingBrand)}
              onOpenChange={(open) => {
                if (!open) setDeletingBrand(null)
              }}
              onDeleted={handleDeleted}
            />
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
                    onClick={() => openEditBrand(row.original)}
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
                    {noBrands ? t("NO_BRANDS_FOUND") : t("NO_BRANDS_MATCH")}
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
            htmlFor="brand-rows-per-page"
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
              id="brand-rows-per-page"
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
            className="hidden size-8 rounded-full bg-muted/50 p-0 hover:bg-muted sm:flex"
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
            className="hidden size-8 rounded-full bg-muted/50 hover:bg-muted sm:flex"
            size="icon"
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