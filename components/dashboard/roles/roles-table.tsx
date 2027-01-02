"use client"

/**
 * @file components/dashboard/roles/roles-table.tsx
 * @role Client data table for managing RBAC roles and permission coverage in the admin dashboard.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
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
  ShieldIcon,
  PencilIcon,
  LayersIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
  Columns3Icon,
  MoreHorizontalIcon,
  Trash2Icon,
  ChevronsLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsRightIcon,
  FilterIcon,
  PlusIcon,
  ArrowUpIcon,
  ArrowDownIcon,
  ArrowUpDownIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { AlertDialogTrigger } from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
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
import { PERMISSIONS } from "@/lib/actions/role"
import { useIsMobile } from "@/hooks/use-mobile"
import type { RoleRecord } from "@/lib/actions/role"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { cn } from "@/lib/utils"
import { DeleteRoleDialog } from "./delete-role-dialog"

const HIDEABLE_COLUMNS = [""]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

interface RoleColorStyle {
  boxClass: string
  badgeClass: string
}

const DEFAULT_ROLE_COLOR: RoleColorStyle = {
  boxClass: "bg-slate-600",
  badgeClass: "bg-muted/70 text-muted-foreground",
}

const ROLE_COLOR_MAP: Record<string, RoleColorStyle> = {
  admin: {
    boxClass: "bg-emerald-600",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  administrator: {
    boxClass: "bg-emerald-600",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  super_admin: {
    boxClass: "bg-rose-600",
    badgeClass: "bg-rose-500/12 text-rose-700 dark:text-rose-400",
  },
  owner: {
    boxClass: "bg-amber-600",
    badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  },
  manager: {
    boxClass: "bg-blue-600",
    badgeClass: "bg-blue-500/12 text-blue-700 dark:text-blue-400",
  },
  moderator: {
    boxClass: "bg-indigo-600",
    badgeClass: "bg-indigo-500/12 text-indigo-700 dark:text-indigo-400",
  },
  editor: {
    boxClass: "bg-cyan-600",
    badgeClass: "bg-cyan-500/12 text-cyan-700 dark:text-cyan-400",
  },
  support: {
    boxClass: "bg-violet-600",
    badgeClass: "bg-violet-500/12 text-violet-700 dark:text-violet-400",
  },
  sales: {
    boxClass: "bg-teal-600",
    badgeClass: "bg-teal-500/12 text-teal-700 dark:text-teal-400",
  },
  inventory: {
    boxClass: "bg-orange-600",
    badgeClass: "bg-orange-500/12 text-orange-700 dark:text-orange-400",
  },
  accountant: {
    boxClass: "bg-lime-600",
    badgeClass: "bg-lime-500/12 text-lime-700 dark:text-lime-400",
  },
  viewer: {
    boxClass: "bg-slate-600",
    badgeClass: "bg-slate-500/12 text-slate-700 dark:text-slate-400",
  },
  user: {
    boxClass: "bg-zinc-600",
    badgeClass: "bg-zinc-500/12 text-zinc-700 dark:text-zinc-400",
  },
  customer: {
    boxClass: "bg-pink-600",
    badgeClass: "bg-pink-500/12 text-pink-700 dark:text-pink-400",
  },
}

function getRoleColorStyle(roleName: string): RoleColorStyle {
  const normalized = roleName
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, "_")
  return ROLE_COLOR_MAP[normalized] ?? DEFAULT_ROLE_COLOR
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<RoleRecord, unknown>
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

interface RolesTableProps {
  initialRoles: RoleRecord[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

interface RoleRowActionsProps {
  role: RoleRecord
  onDeleted: (deletedId: string) => void
}

function RoleRowActions({ role, onDeleted }: RoleRowActionsProps) {
  const t = useTranslations("RolesManagement")

  return (
    <div onClick={(e) => e.stopPropagation()}>
      <DeleteRoleDialog
        roleId={role.id}
        roleName={role.name}
        onDeleted={onDeleted}
      >
        <div className="flex items-center justify-end">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="flex size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
              >
                <MoreHorizontalIcon className="size-4" />
                <span className="sr-only">{t("ACTIONS_LABEL")}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="w-40 rounded-2xl text-xs"
            >
              <DropdownMenuItem asChild className="rounded-xl">
                <Link
                  href={`${APP_ROUTES.DASHBOARD.TEAM.ROLES}/${role.id}/edit`}
                  className="flex cursor-pointer items-center"
                >
                  <PencilIcon className="me-2 size-3.5" />
                  {t("EDIT_ROLE")}
                </Link>
              </DropdownMenuItem>
              <AlertDialogTrigger asChild>
                <DropdownMenuItem className="cursor-pointer rounded-xl text-destructive focus:text-destructive">
                  <Trash2Icon className="me-2 size-3.5" />
                  {t("DELETE_ROLE")}
                </DropdownMenuItem>
              </AlertDialogTrigger>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </DeleteRoleDialog>
    </div>
  )
}

export function RolesTable({
  initialRoles,
  initialIsMobile = false,
  header,
}: RolesTableProps) {
  const t = useTranslations("RolesManagement")
  const isMobile = useIsMobile()
  const router = useRouter()

  const [data, setData] = React.useState<RoleRecord[]>(() => initialRoles)
  const [currentTab, setCurrentTab] = React.useState<
    "all" | "active" | "empty"
  >("all")
  const [searchQuery, setSearchQuery] = React.useState("")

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

  const filteredData = React.useMemo(() => {
    return data.filter((role) => {
      const permCount = role.permissions?.length || 0
      if (currentTab === "active" && permCount === 0) return false
      if (currentTab === "empty" && permCount > 0) return false

      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase().trim()
      return (
        role.name.toLowerCase().includes(q) ||
        (role.description || "").toLowerCase().includes(q)
      )
    })
  }, [data, currentTab, searchQuery])

  const hasActiveFilters = currentTab !== "all" || Boolean(searchQuery.trim())

  const resetFilters = React.useCallback(() => {
    setCurrentTab("all")
    setSearchQuery("")
  }, [])

  const activeCount = React.useMemo(
    () => data.filter((r) => (r.permissions?.length || 0) > 0).length,
    [data]
  )
  const emptyCount = React.useMemo(
    () => data.filter((r) => (r.permissions?.length || 0) === 0).length,
    [data]
  )

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initial: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((colId) => {
        initial[colId] = !initialIsMobile
      })
      return initial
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

  const columns = React.useMemo<ColumnDef<RoleRecord>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        enableHiding: false,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_ROLE")} />
        ),
        cell: ({ row }) => {
          const colorStyle = getRoleColorStyle(row.original.name)
          return (
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full",
                  colorStyle.boxClass
                )}
              >
                <ShieldIcon className="size-4 text-white" />
              </div>
              <div className="flex max-w-xs min-w-0 flex-col gap-0.5 sm:max-w-md">
                <span className="truncate text-sm font-medium text-foreground capitalize">
                  {row.original.name}
                </span>
                <span className="hidden truncate font-mono text-[11px] text-muted-foreground md:flex">
                  {row.original.description || t("NO_DESCRIPTION")}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "permissions",
        accessorFn: (row) => row.permissions?.length || 0,
        enableHiding: true,
        header: ({ column }) => (
          <div className="flex justify-center">
            <SortableHeader column={column} label={t("COLUMN_PERMISSIONS")} />
          </div>
        ),
        cell: ({ row }) => {
          const totalPermissions = Object.keys(PERMISSIONS).length
          const colorStyle = getRoleColorStyle(row.original.name)

          return (
            <div className="flex justify-center">
              <Badge
                variant="outline"
                className={cn(
                  "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                  colorStyle.badgeClass
                )}
              >
                <LayersIcon className="size-3 opacity-80" />
                <span dir="ltr" className="tabular-nums">
                  {row.original.permissions?.length || 0} / {totalPermissions}
                </span>
              </Badge>
            </div>
          )
        },
      },
      {
        id: "actions",
        enableHiding: false,
        cell: ({ row }) => (
          <RoleRowActions
            role={row.original}
            onDeleted={(deletedId) => {
              captureScrollPosition()
              if (
                pagination.pageIndex > 0 &&
                filteredData.length -
                  pagination.pageIndex * pagination.pageSize ===
                  1
              ) {
                setPagination((current) => ({
                  ...current,
                  pageIndex: current.pageIndex - 1,
                }))
              }
              setData((current) =>
                current.filter((role) => role.id !== deletedId)
              )
            }}
          />
        ),
      },
    ],
    [
      captureScrollPosition,
      filteredData.length,
      pagination.pageIndex,
      pagination.pageSize,
      t,
    ]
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
    getRowId: (row) => String(row.id),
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
    name: t("COLUMN_ROLE"),
    permissions: t("COLUMN_PERMISSIONS"),
  }

  const filterTabs = [
    ["all", t("FILTER_ALL"), data.length],
    ["active", t("FILTER_ACTIVE"), activeCount],
    ["empty", t("FILTER_EMPTY"), emptyCount],
  ] as const

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <div className="overflow-hidden rounded-3xl bg-background">
        <div className="flex w-full items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={t("SEARCH_PLACEHOLDER")}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value)
                table.setPageIndex(0)
              }}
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
                <span className="sr-only">{t("CLEAR_SEARCH")}</span>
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
                  resetFilters()
                  table.setPageIndex(0)
                }}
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
                    title={t("FILTER_BUTTON")}
                  >
                    <FilterIcon className="size-3.5" />
                    <span className="sr-only">{t("FILTER_BUTTON")}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-40 rounded-2xl text-xs"
                >
                  {filterTabs.map(([key, label, count]) => (
                    <DropdownMenuItem
                      key={key}
                      onClick={() => {
                        setCurrentTab(key)
                        table.setPageIndex(0)
                      }}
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
                  onClick={() => {
                    setCurrentTab(key)
                    table.setPageIndex(0)
                  }}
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
                  .filter((col) => col.getCanHide())
                  .map((col) => (
                    <DropdownMenuCheckboxItem
                      key={col.id}
                      checked={col.getIsVisible()}
                      onCheckedChange={(value) =>
                        col.toggleVisibility(Boolean(value))
                      }
                      className="rounded-xl"
                    >
                      {columnLabelsMap[col.id] || col.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Link href={APP_ROUTES.DASHBOARD.TEAM.CREATE_ROLES}>
              <Button
                variant="default"
                size="icon"
                className="size-9 rounded-full shadow-none sm:hidden"
                title={t("CREATE_ROLE")}
              >
                <PlusIcon className="size-3.5" />
                <span className="sr-only">{t("CREATE_ROLE")}</span>
              </Button>
              <Button
                variant="default"
                size="sm"
                className="hidden h-9 gap-1.5 rounded-full px-4 text-xs shadow-none sm:inline-flex"
              >
                <PlusIcon className="size-3.5" />
                <span>{t("CREATE_ROLE")}</span>
              </Button>
            </Link>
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
              {table.getRowModel().rows?.length ? (
                table.getRowModel().rows.map((row) => (
                  <TableRow
                    key={row.id}
                    onClick={() =>
                      router.push(
                        `${APP_ROUTES.DASHBOARD.TEAM.ROLES}/${row.original.id}/edit`
                      )
                    }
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
                    className="h-28 text-center text-xs text-muted-foreground"
                  >
                    {t("no_roles_found")}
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
            htmlFor="rows-per-page"
            className="text-[11px] font-medium whitespace-nowrap max-sm:sr-only sm:text-xs"
          >
            {t("ROWS_PER_PAGE")}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value) => table.setPageSize(Number(value))}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-16 shrink-0 rounded-full border-0 bg-muted/60 px-2.5 text-xs shadow-none sm:w-18"
              id="rows-per-page"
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
          <span className="ms-1.5 shrink-0 whitespace-nowrap tabular-nums">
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
    </div>
  )
}