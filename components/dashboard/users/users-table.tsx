"use client"

/**
 * @file components/dashboard/users/users-table.tsx
 * @role Client data table for managing user accounts, statuses, and roles in the admin dashboard.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type Column,
  type ColumnDef,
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
  CircleAlertIcon,
  CircleCheckIcon,
  CircleXIcon,
  Columns3Icon,
  CopyIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ShieldAlertIcon,
  Trash2Icon,
  UserCheckIcon,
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
  DropdownMenuSeparator,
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
import { StorageImage } from "@/components/shared/storage-image"
import { useIsMobile } from "@/hooks/use-mobile"
import { cn } from "@/lib/utils"
import type { AdminUserSummary, UserStatus } from "@/lib/actions/users/types"

import { CreateUser } from "./create-user"
import { DeleteUserDialog } from "./delete-user-dialog"
import { EditUserDialog } from "./edit-user-dialog"
import { UserStatusDialog } from "./user-status-dialog"

const HIDEABLE_COLUMNS = ["phone", "gender", "roles", "created_at"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminUserSummary, unknown>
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

interface UsersTableProps {
  data: AdminUserSummary[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function UsersTable({
  data: initialData,
  initialIsMobile = false,
  header,
}: UsersTableProps) {
  const t = useTranslations("UsersManagement")
  const isMobile = useIsMobile()

  const [data, setData] = React.useState<AdminUserSummary[]>(() => initialData)
  const [currentTab, setCurrentTab] = React.useState<"all" | UserStatus>("all")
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
    return data.filter((item) => {
      const matchesTab = currentTab === "all" || item.status === currentTab
      if (!matchesTab) return false

      if (!searchQuery.trim()) return true

      const query = searchQuery.toLowerCase().trim()
      const fullName = [item.first_name, item.last_name]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
      const email = (item.email || "").toLowerCase()
      const phone = (item.phone || "").toLowerCase()
      const gender = (item.gender || "").toLowerCase()

      return (
        fullName.includes(query) ||
        email.includes(query) ||
        phone.includes(query) ||
        gender.includes(query)
      )
    })
  }, [data, currentTab, searchQuery])

  const hasActiveFilters = currentTab !== "all" || Boolean(searchQuery.trim())

  const resetFilters = React.useCallback(() => {
    setCurrentTab("all")
    setSearchQuery("")
  }, [])

  const activeCount = React.useMemo(
    () => data.filter((item) => item.status === "active").length,
    [data]
  )
  const bannedCount = React.useMemo(
    () => data.filter((item) => item.status === "banned").length,
    [data]
  )

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initial: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((col) => {
        initial[col] = !initialIsMobile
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
      HIDEABLE_COLUMNS.forEach((col) => {
        nextVisibility[col] = !isMobile
      })
      return nextVisibility
    })

    setPagination((prev) => ({
      ...prev,
      pageSize: isMobile ? 20 : 10,
      pageIndex: 0,
    }))
  }, [isMobile])

  const handleUserCreated = React.useCallback(
    (newUser: AdminUserSummary) => {
      captureScrollPosition()
      setData((prev) =>
        prev.some((item) => item.id === newUser.id)
          ? prev.map((item) => (item.id === newUser.id ? newUser : item))
          : [newUser, ...prev]
      )
    },
    [captureScrollPosition]
  )

  const columns = React.useMemo<ColumnDef<AdminUserSummary>[]>(
    () => [
      {
        id: "user",
        accessorFn: (row) =>
          [row.first_name, row.last_name].filter(Boolean).join(" ") ||
          t("ANONYMOUS_USER"),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_USER")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const fullName = [row.original.first_name, row.original.last_name]
            .filter(Boolean)
            .join(" ")
          return (
            <div className="flex items-center gap-2.5">
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70">
                {row.original.avatar ? (
                  <StorageImage
                    src={row.original.avatar}
                    bucket="avatars"
                    alt={fullName || t("ANONYMOUS_USER")}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <span className="text-xs font-bold text-foreground uppercase">
                    {row.original.first_name ? (
                      row.original.first_name[0]
                    ) : (
                      <UserCheckIcon className="size-3.5" />
                    )}
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-0.5">
                <span className="text-sm font-medium text-foreground">
                  {fullName || t("ANONYMOUS_USER")}
                </span>
                <span className="truncate font-mono text-[11px] text-muted-foreground">
                  {row.original.email || "—"}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "phone",
        accessorKey: "phone",
        header: t("COLUMN_PHONE"),
        enableHiding: true,
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.phone || "—"}
          </span>
        ),
      },
      {
        id: "gender",
        accessorKey: "gender",
        header: t("GENDER_LABEL"),
        enableHiding: true,
        cell: ({ row }) => {
          const gender = row.original.gender
          const label =
            gender === "male"
              ? t("GENDER_MALE")
              : gender === "female"
                ? t("GENDER_FEMALE")
                : gender === "other"
                  ? t("GENDER_OTHER")
                  : gender || "—"
          return <span className="text-xs text-muted-foreground">{label}</span>
        },
      },
      {
        id: "roles",
        accessorFn: (row) => (Array.isArray(row.roles) ? row.roles.length : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_ROLES")} />
        ),
        enableHiding: true,
        cell: ({ row }) => {
          const roles = Array.isArray(row.original.roles)
            ? (row.original.roles as string[])
            : []

          return (
            <div className="flex flex-wrap gap-1">
              {roles.length > 0 ? (
                roles.map((r: string) => (
                  <Badge
                    key={r}
                    variant="secondary"
                    className="truncate rounded-full bg-muted/70 px-2.5 py-0.5 text-[11px] leading-tight font-normal text-foreground"
                  >
                    {r}
                  </Badge>
                ))
              ) : (
                <Badge
                  variant="secondary"
                  className="truncate rounded-full bg-muted/50 px-2.5 py-0.5 text-[11px] leading-tight font-normal text-muted-foreground"
                >
                  {t("NO_ROLES")}
                </Badge>
              )}
            </div>
          )
        },
      },
      {
        id: "status",
        accessorKey: "status",
        header: ({ column }) => (
          <div className="flex justify-center">
            <SortableHeader column={column} label={t("COLUMN_STATUS")} />
          </div>
        ),
        enableHiding: true,
        cell: ({ row }) => {
          const status = row.original.status
          return (
            <div className="flex justify-center">
              <Badge
                variant="outline"
                className={cn(
                  "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                  status === "active"
                    ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                    : status === "suspended"
                      ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                      : "bg-destructive/12 text-destructive"
                )}
              >
                {status === "active" && (
                  <CircleCheckIcon className="size-3.5 fill-emerald-500 text-background" />
                )}
                {status === "suspended" && (
                  <CircleAlertIcon className="size-3.5 fill-amber-500 text-background" />
                )}
                {status === "banned" && (
                  <CircleXIcon className="size-3.5 fill-destructive text-background" />
                )}
                <span className="capitalize">
                  {status === "active"
                    ? t("STATUS_ACTIVE")
                    : status === "suspended"
                      ? t("STATUS_SUSPENDED")
                      : status === "banned"
                        ? t("STATUS_BANNED")
                        : status}
                </span>
              </Badge>
            </div>
          )
        },
      },
      {
        id: "created_at",
        accessorKey: "created_at",
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_JOINED")} />
        ),
        enableHiding: true,
        cell: ({ row }) => {
          const date = new Date(row.original.created_at)
          return (
            <span className="text-xs text-muted-foreground tabular-nums">
              {date.toLocaleDateString()}
            </span>
          )
        },
      },
      {
        id: "actions",
        enableHiding: false,
        cell: ({ row }) => {
          const userDisplayName =
            [row.original.first_name, row.original.last_name]
              .filter(Boolean)
              .join(" ") ||
            row.original.email ||
            t("ANONYMOUS_USER")

          return (
            <div className="flex items-center justify-end">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
                  >
                    <MoreHorizontalIcon className="size-4" />
                    <span className="sr-only">{t("ACTIONS_LABEL")}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="end"
                  className="w-44 rounded-2xl text-xs"
                >
                  <DropdownMenuItem
                    className="cursor-pointer rounded-xl"
                    onClick={() => {
                      if (row.original.email) {
                        navigator.clipboard.writeText(row.original.email)
                        toast.success(t("EMAIL_COPIED_SUCCESS"))
                      }
                    }}
                  >
                    <CopyIcon className="me-2 size-3.5" />
                    {t("COPY_EMAIL_ACTION")}
                  </DropdownMenuItem>

                  <EditUserDialog
                    user={row.original}
                    onSuccess={(updatedUser: AdminUserSummary) => {
                      captureScrollPosition()
                      setData((prev) =>
                        prev.map((u) =>
                          u.id === updatedUser.id ? updatedUser : u
                        )
                      )
                    }}
                  >
                    <DropdownMenuItem
                      onSelect={(e) => e.preventDefault()}
                      className="cursor-pointer rounded-xl"
                    >
                      <PencilIcon className="me-2 size-3.5" />
                      {t("EDIT_USER_ACTION")}
                    </DropdownMenuItem>
                  </EditUserDialog>

                  <UserStatusDialog
                    user={row.original}
                    onSuccess={(
                      userId: string,
                      newStatus: UserStatus,
                      banReason?: string
                    ) => {
                      captureScrollPosition()
                      setData((prev) =>
                        prev.map((u) =>
                          u.id === userId
                            ? {
                                ...u,
                                status: newStatus,
                                ban_reason: banReason || null,
                                banned_at:
                                  newStatus === "banned"
                                    ? new Date().toISOString()
                                    : null,
                              }
                            : u
                        )
                      )
                    }}
                  >
                    <DropdownMenuItem
                      onSelect={(e) => e.preventDefault()}
                      className="cursor-pointer rounded-xl"
                    >
                      <ShieldAlertIcon className="me-2 size-3.5" />
                      {t("CHANGE_STATUS_ACTION")}
                    </DropdownMenuItem>
                  </UserStatusDialog>

                  <DropdownMenuSeparator />
                  <DeleteUserDialog
                    userId={row.original.id}
                    userName={userDisplayName}
                    onDeleted={(deletedId: string) => {
                      captureScrollPosition()
                      setData((prev) => prev.filter((u) => u.id !== deletedId))
                    }}
                  >
                    <DropdownMenuItem
                      onSelect={(e) => e.preventDefault()}
                      className="cursor-pointer rounded-xl text-destructive focus:bg-destructive/10 focus:text-destructive"
                    >
                      <Trash2Icon className="me-2 size-3.5" />
                      {t("DELETE_ACCOUNT")}
                    </DropdownMenuItem>
                  </DeleteUserDialog>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )
        },
      },
    ],
    [captureScrollPosition, t]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredData,
    columns,
    state: { sorting, columnVisibility, columnFilters, pagination },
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
    user: t("COLUMN_USER"),
    phone: t("COLUMN_PHONE"),
    gender: t("GENDER_LABEL"),
    roles: t("COLUMN_ROLES"),
    status: t("COLUMN_STATUS"),
    created_at: t("COLUMN_JOINED"),
  }

  const filterTabs = [
    ["all", t("FILTER_ALL"), data.length],
    ["active", t("FILTER_ACTIVE"), activeCount],
    ["banned", t("FILTER_BANNED"), bannedCount],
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
                  .filter(
                    (col) =>
                      typeof col.accessorFn !== "undefined" && col.getCanHide()
                  )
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

            <CreateUser onSuccess={handleUserCreated}>
              <Button
                variant="default"
                size="sm"
                className="size-9 shrink-0 gap-1.5 rounded-full p-0 text-xs shadow-none sm:w-auto sm:px-4"
                title={t("CREATE_USER_BUTTON")}
              >
                <PlusIcon className="size-3.5" />
                <span className="sr-only sm:not-sr-only">
                  {t("CREATE_USER_BUTTON")}
                </span>
              </Button>
            </CreateUser>
          </div>
        </div>

        <div
          ref={tableScrollRef}
          className="overflow-x-auto [overflow-anchor:none]"
        >
          <Table className="w-full border-separate border-spacing-0">
            <TableHeader>
              {table.getHeaderGroups().map((group) => (
                <TableRow key={group.id} className="hover:bg-transparent">
                  {group.headers.map((header) => (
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
                    {t("NO_USERS_FOUND")}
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
            className="text-xs font-medium whitespace-nowrap max-sm:sr-only"
          >
            {t("ROWS_PER_PAGE")}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(val) => table.setPageSize(Number(val))}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-18 shrink-0 rounded-full border-0 bg-muted/60 text-xs shadow-none"
              id="rows-per-page"
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="rounded-2xl text-xs">
              <SelectGroup>
                {[10, 20, 30, 50].map((size) => (
                  <SelectItem key={size} value={`${size}`} className="text-xs">
                    {size}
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