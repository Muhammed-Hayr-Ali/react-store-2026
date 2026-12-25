"use client"

/**
 * @file components/dashboard/categories/categories-table.tsx
 * @role Client data table for managing hierarchical product categories in the admin dashboard.
 *
 * Overview & Responsibilities:
 * - Builds and renders a hierarchical category tree (`categoryTree` and `categoryDepthById`)
 *   preserving parent-child nesting with visual indentation while filtering by search query
 *   (name, Arabic name, slug) and status ("all", "active", "inactive").
 * - Provides pill/rounded-full desktop filter tabs, a mobile filter dropdown, a quick filter
 *   reset button when filters are active, sortable column headers, column visibility toggles,
 *   and mobile-aware default column hiding and pagination sizing.
 * - Supports creating categories via `CategoryForm`, editing via row click or row actions,
 *   and deleting via `DeleteCategoryDialog` (detaching child categories safely in local state),
 *   keeping `useEffect` strictly to viewport breakpoint synchronization.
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
  CornerDownRightIcon,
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
import { useIsMobile } from "@/hooks/use-mobile"
import type { Category } from "@/lib/actions/categories"
import { CategoryForm } from "./category-form"
import { DeleteCategoryDialog } from "./delete-category-dialog"

type CategoryFilter = "all" | "active" | "inactive"
const HIDEABLE_COLUMNS = ["sort_order", "status"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<Category, unknown>
  label: string
}) {
  const sorted = column.getIsSorted()

  return (
    <button
      type="button"
      onClick={() => column.toggleSorting(sorted === "asc")}
      className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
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

interface CategoriesTableProps {
  initialCategories: Category[]
  categoryImages?: string[]
  initialIsMobile?: boolean
}

interface CategoryRowActionsProps {
  category: Category
  onEdit: (category: Category) => void
  onDelete: (category: Category) => void
}

function CategoryRowActions({
  category,
  onEdit,
  onDelete,
}: CategoryRowActionsProps) {
  const t = useTranslations("CategoriesManagement")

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
            onClick={() => onEdit(category)}
            className="cursor-pointer"
          >
            <PencilIcon className="me-2 size-3.5" />
            {t("EDIT_ACTION")}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => onDelete(category)}
            className="cursor-pointer text-destructive focus:text-destructive"
          >
            <Trash2Icon className="me-2 size-3.5" />
            {t("DELETE_ACTION")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

export function CategoriesTable({
  initialCategories,
  initialIsMobile = false,
}: CategoriesTableProps) {
  const locale = useLocale()
  const t = useTranslations("CategoriesManagement")
  const isMobile = useIsMobile()
  const [categories, setCategories] =
    React.useState<Category[]>(initialCategories)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<CategoryFilter>("all")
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
  const [editingCategory, setEditingCategory] = React.useState<Category | null>(
    null
  )
  const [deletingCategory, setDeletingCategory] =
    React.useState<Category | null>(null)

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
      window.scrollTo({ top: saved.windowY, behavior: "instant" as ScrollBehavior })
    }

    restore()
    const rafId = window.requestAnimationFrame(restore)
    return () => window.cancelAnimationFrame(rafId)
  }, [categories])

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
    () => categories.filter((category) => category.is_active === true).length,
    [categories]
  )
  const inactiveCount = categories.length - activeCount

  const filteredCategories = React.useMemo(() => {
    const query = search.trim().toLocaleLowerCase()

    return categories.filter((category) => {
      const isActive = category.is_active === true
      if (filter === "active" && !isActive) return false
      if (filter === "inactive" && isActive) return false
      if (!query) return true

      return [category.name, category.name_ar, category.slug]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(query))
    })
  }, [categories, filter, search])

  const categoryTree = React.useMemo(() => {
    const visibleIds = new Set(
      filteredCategories.map((category) => category.id)
    )
    const childrenByParent = new Map<string | null, Category[]>()

    for (const category of filteredCategories) {
      const parentId =
        category.parent_id && visibleIds.has(category.parent_id)
          ? category.parent_id
          : null
      const siblings = childrenByParent.get(parentId) ?? []
      siblings.push(category)
      childrenByParent.set(parentId, siblings)
    }

    const sortSiblings = (siblings: Category[]) =>
      siblings.sort(
        (left, right) =>
          (left.sort_order ?? 0) - (right.sort_order ?? 0) ||
          left.name.localeCompare(right.name)
      )
    const rows: { category: Category; depth: number }[] = []
    const visited = new Set<string>()

    const addBranch = (category: Category, depth: number) => {
      if (visited.has(category.id)) return
      visited.add(category.id)
      rows.push({ category, depth })

      for (const child of sortSiblings(
        childrenByParent.get(category.id) ?? []
      )) {
        addBranch(child, depth + 1)
      }
    }

    for (const root of sortSiblings(childrenByParent.get(null) ?? [])) {
      addBranch(root, 0)
    }

    for (const category of filteredCategories) {
      addBranch(category, 0)
    }

    return rows
  }, [filteredCategories])

  const categoryDepthById = React.useMemo(
    () =>
      new Map(categoryTree.map(({ category, depth }) => [category.id, depth])),
    [categoryTree]
  )
  const tableData = React.useMemo(
    () => categoryTree.map(({ category }) => category),
    [categoryTree]
  )

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const openEditCategory = React.useCallback((category: Category) => {
    setEditingCategory(category)
    setFormOpen(true)
  }, [])

  const handleSaved = (savedCategory: Category) => {
    captureScrollPosition()
    setCategories((current) => {
      const exists = current.some(
        (category) => category.id === savedCategory.id
      )
      return exists
        ? current.map((category) =>
            category.id === savedCategory.id ? savedCategory : category
          )
        : [...current, savedCategory]
    })
  }

  const handleDeleted = (category: Category) => {
    captureScrollPosition()
    setCategories((current) =>
      current
        .filter((item) => item.id !== category.id)
        .map((item) =>
          item.parent_id === category.id ? { ...item, parent_id: null } : item
        )
    )
  }

  const columns = React.useMemo<ColumnDef<Category>[]>(
    () => [
      {
        id: "name",
        accessorFn: (category) =>
          locale === "ar" ? category.name_ar || category.name : category.name,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CATEGORY")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const category = row.original
          const depth = categoryDepthById.get(category.id) ?? 0

          return (
            <div
              className="flex min-w-0 items-center gap-2.5"
              style={{ paddingInlineStart: `${depth * 16}px` }}
            >
              {depth > 0 && (
                <CornerDownRightIcon
                  aria-hidden="true"
                  className="size-3.5 shrink-0 text-muted-foreground rtl:rotate-y-180"
                />
              )}
              <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[50%] bg-secondary corner-squircle">
                {category.image_url ? (
                  <StorageImage
                    src={category.image_url}
                    bucket="public"
                    alt={category.image_alt || category.name}
                    fill
                    sizes="28px"
                    className="size-full object-cover"
                  />
                ) : (
                  <TagsIcon className="size-3.5 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start">
                <span
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  className="truncate text-sm font-normal text-foreground"
                >
                  {locale === "ar"
                    ? category.name_ar || category.name
                    : category.name}
                </span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  /{category.slug}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "sort_order",
        accessorFn: (category) => category.sort_order ?? 0,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_SORT_ORDER")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground tabular-nums">
            {row.original.sort_order ?? 0}
          </span>
        ),
      },
      {
        id: "status",
        accessorFn: (category) => (category.is_active === true ? 1 : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const isActive = row.original.is_active === true
          return (
            <Badge
              variant="outline"
              className={`gap-1 truncate rounded-full px-2 py-0.5 text-xs leading-tight font-normal ${
                isActive
                  ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "border-amber-500/30 text-amber-600 dark:text-amber-400"
              }`}
            >
              {isActive ? (
                <CircleCheckIcon className="size-3 fill-emerald-500 text-background" />
              ) : (
                <CircleAlertIcon className="size-3 fill-amber-500 text-background" />
              )}
              <span className="capitalize">
                {isActive ? t("ACTIVE") : t("INACTIVE")}
              </span>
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
          <CategoryRowActions
            category={row.original}
            onEdit={openEditCategory}
            onDelete={setDeletingCategory}
          />
        ),
      },
    ],
    [categoryDepthById, locale, t, openEditCategory]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: tableData,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (category) => category.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const selectFilter = (nextFilter: CategoryFilter) => {
    setFilter(nextFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const prepareCreateForm = () => {
    setEditingCategory(null)
  }

  const noCategories = categories.length === 0
  const columnLabels: Record<string, string> = {
    sort_order: t("COLUMN_SORT_ORDER"),
    status: t("COLUMN_STATUS"),
  }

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
              <DropdownMenuContent align="end" className="w-36 text-xs">
                {(["all", "active", "inactive"] as const).map((value) => (
                  <DropdownMenuItem
                    key={value}
                    onClick={() => selectFilter(value)}
                    className="flex cursor-pointer items-center justify-between"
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
                      className="px-1 py-0 text-[10px]"
                    >
                      {value === "all"
                        ? categories.length
                        : value === "active"
                          ? activeCount
                          : inactiveCount}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden h-8 shrink-0 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
            {(["all", "active", "inactive"] as const).map((value) => (
              <button
                key={value}
                type="button"
                onClick={() => selectFilter(value)}
                aria-pressed={filter === value}
                className={`inline-flex h-full items-center justify-center rounded-full px-2.5 text-xs font-medium transition-colors ${
                  filter === value
                    ? "bg-muted font-semibold text-foreground shadow-xs"
                    : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
                }`}
              >
                {value === "all"
                  ? t("FILTER_ALL")
                  : value === "active"
                    ? t("FILTER_ACTIVE")
                    : t("FILTER_INACTIVE")}

                <Badge
                  variant="secondary"
                  className="ms-1.5 rounded-full px-1.5 py-0 text-[10px]"
                >
                  {value === "all"
                    ? categories.length
                    : value === "active"
                      ? activeCount
                      : inactiveCount}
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

          <CategoryForm
            open={formOpen}
            category={editingCategory}
            categories={categories}
            trigger={
              <Button
                type="button"
                onClick={prepareCreateForm}
                size="sm"
                className="size-8 shrink-0 gap-1.5 p-0 text-xs sm:h-8 sm:w-auto sm:px-3"
                title={t("CREATE_CATEGORY")}
              >
                <PlusIcon className="size-3.5" />
                <span className="sr-only sm:not-sr-only">
                  {t("CREATE_CATEGORY")}
                </span>
              </Button>
            }
            onOpenChange={setFormOpen}
            onSaved={handleSaved}
          />

          <DeleteCategoryDialog
            category={deletingCategory}
            open={Boolean(deletingCategory)}
            onOpenChange={(open) => {
              if (!open) setDeletingCategory(null)
            }}
            onDeleted={handleDeleted}
          />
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
                    onClick={() => openEditCategory(row.original)}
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
                    {noCategories
                      ? t("NO_CATEGORIES_FOUND")
                      : t("NO_CATEGORIES_MATCH")}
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
            htmlFor="category-rows-per-page"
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
              id="category-rows-per-page"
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
            className="hidden size-8 sm:flex"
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