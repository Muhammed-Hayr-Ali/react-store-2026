"use client"

/**
 * @file components/dashboard/reviews/reviews-table.tsx
 * @role Client data table for moderating and filtering customer product reviews in the admin dashboard.
 *
 * Overview & Responsibilities:
 * - Displays customer reviews in a responsive TanStack Table v8 data grid with instant search
 *   by reviewer name, product name, or review content and moderation status filtering
 *   ("all", "approved", "pending") using rounded-full desktop filter tabs, a mobile filter
 *   dropdown, and a quick filter reset action.
 * - Supports interactive column sorting on reviewer, product, rating, approval status, and
 *   creation date, alongside column visibility toggles, product navigation links, and
 *   mobile-aware default column hiding and pagination sizing.
 * - Supports row-click status moderation via `ReviewStatusDialog`, row action menus, and
 *   deletion via `DeleteReviewDialog`, updating local state directly while keeping
 *   `useEffect` strictly to viewport breakpoint synchronization.
 */

import * as React from "react"
import Link from "next/link"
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
  ClockIcon,
  CircleCheckIcon,
  Columns3Icon,
  ExternalLinkIcon,
  FilterIcon,
  MoreHorizontalIcon,
  PencilIcon,
  RotateCcwIcon,
  SearchIcon,
  StarIcon,
  Trash2Icon,
  UserIcon,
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
import type { ReviewWithUser } from "@/lib/actions/reviews/types"
import { DeleteReviewDialog } from "./delete-review-dialog"
import { ReviewStatusDialog } from "./review-status-dialog"

type ReviewFilter = "all" | "approved" | "pending"
const HIDEABLE_COLUMNS = ["product", "rating", "content", "status", "created_at"]

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<ReviewWithUser, unknown>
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

interface ReviewsTableProps {
  initialReviews: ReviewWithUser[]
  initialIsMobile?: boolean
}

interface ReviewRowActionsProps {
  review: ReviewWithUser
  locale: string
  onEdit: (review: ReviewWithUser) => void
  onDelete: (review: ReviewWithUser) => void
}

function ReviewRowActions({
  review,
  locale,
  onEdit,
  onDelete,
}: ReviewRowActionsProps) {
  const t = useTranslations("ReviewsManagement")
  const productSlug = review.product?.slug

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
        <DropdownMenuContent align="end" className="w-44 text-xs">
          <DropdownMenuItem
            onClick={() => onEdit(review)}
            className="cursor-pointer"
          >
            <PencilIcon className="me-2 size-3.5" />
            {t("CHANGE_STATUS_ACTION")}
          </DropdownMenuItem>
          {productSlug && (
            <DropdownMenuItem asChild className="cursor-pointer">
              <Link href={`/${locale}/product/${productSlug}`}>
                <ExternalLinkIcon className="me-2 size-3.5" />
                {t("VIEW_PRODUCT_ACTION")}
              </Link>
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            onSelect={() => onDelete(review)}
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

export function ReviewsTable({
  initialReviews,
  initialIsMobile = false,
}: ReviewsTableProps) {
  const locale = useLocale()
  const t = useTranslations("ReviewsManagement")
  const isMobile = useIsMobile()
  const [reviews, setReviews] = React.useState<ReviewWithUser[]>(initialReviews)
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<ReviewFilter>("all")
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

  const [statusDialogOpen, setStatusDialogOpen] = React.useState(false)
  const [editingReview, setEditingReview] =
    React.useState<ReviewWithUser | null>(null)
  const [deletingReview, setDeletingReview] =
    React.useState<ReviewWithUser | null>(null)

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
  }, [reviews])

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

  const approvedCount = React.useMemo(
    () => reviews.filter((review) => review.is_approved === true).length,
    [reviews]
  )
  const pendingCount = reviews.length - approvedCount

  const filteredReviews = React.useMemo(() => {
    const query = search.trim().toLocaleLowerCase()

    return reviews.filter((review) => {
      const isApproved = review.is_approved === true
      if (filter === "approved" && !isApproved) return false
      if (filter === "pending" && isApproved) return false
      if (!query) return true

      const fullName = review.user?.first_name
        ? `${review.user.first_name} ${review.user.last_name || ""}`.trim()
        : ""
      const productName = review.product?.name ?? ""

      return [review.content, fullName, productName]
        .filter(Boolean)
        .some((value) => value!.toLocaleLowerCase().includes(query))
    })
  }, [reviews, filter, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const openEditReview = React.useCallback((review: ReviewWithUser) => {
    setEditingReview(review)
    setStatusDialogOpen(true)
  }, [])

  const handleSaved = (savedReview: ReviewWithUser) => {
    captureScrollPosition()
    setReviews((current) =>
      current.map((review) =>
        review.id === savedReview.id
          ? { ...review, is_approved: savedReview.is_approved }
          : review
      )
    )
  }

  const handleDeleted = (review: ReviewWithUser) => {
    captureScrollPosition()
    setReviews((current) => current.filter((item) => item.id !== review.id))
  }

  const columns = React.useMemo<ColumnDef<ReviewWithUser>[]>(
    () => [
      {
        id: "user",
        accessorFn: (review) =>
          review.user?.first_name
            ? `${review.user.first_name} ${review.user.last_name || ""}`.trim()
            : t("ANONYMOUS"),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_USER")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const review = row.original
          const imageUrl = review.user?.avatar
          const fullName = review.user?.first_name
            ? `${review.user.first_name} ${review.user.last_name || ""}`.trim()
            : t("ANONYMOUS")

          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[50%] bg-secondary corner-squircle">
                {imageUrl ? (
                  <StorageImage
                    src={imageUrl}
                    bucket="avatars"
                    alt={fullName}
                    fill
                    sizes="28px"
                    className="size-full object-cover"
                  />
                ) : (
                  <UserIcon className="size-3.5 text-primary" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start">
                <span
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  className="truncate text-sm font-normal text-foreground"
                >
                  {fullName}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "product",
        accessorFn: (review) => review.product?.name ?? "",
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_PRODUCT")} />
        ),
        cell: ({ row }) => {
          const product = row.original.product
          if (!product) {
            return (
              <span className="text-xs text-muted-foreground">—</span>
            )
          }

          return (
            <Link
              href={`/${locale}/product/${product.slug}`}
              onClick={(event) => event.stopPropagation()}
              className="inline-flex max-w-48 items-center gap-1 text-xs font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
              title={product.name}
            >
              <span className="truncate">{product.name}</span>
              <ExternalLinkIcon className="size-3 shrink-0 text-muted-foreground" />
            </Link>
          )
        },
      },
      {
        id: "rating",
        accessorFn: (review) => review.rating,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_RATING")} />
        ),
        cell: ({ row }) => (
          <div className="flex items-center gap-1 text-amber-500">
            <StarIcon className="size-3.5 fill-current" />
            <span className="text-xs font-semibold text-foreground tabular-nums">
              {row.original.rating}
            </span>
          </div>
        ),
      },
      {
        id: "content",
        accessorFn: (review) => review.content,
        header: t("COLUMN_CONTENT"),
        cell: ({ row }) => (
          <div className="max-w-50 sm:max-w-75">
            <p
              className="truncate text-xs text-muted-foreground"
              title={row.original.content}
            >
              {row.original.content}
            </p>
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (review) => (review.is_approved === true ? 1 : 0),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const isApproved = row.original.is_approved === true
          return (
            <Badge
              variant="outline"
              className={`gap-1 truncate rounded-full px-2 py-0.5 text-xs leading-tight font-normal ${
                isApproved
                  ? "border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
                  : "border-amber-500/30 text-amber-600 dark:text-amber-400"
              }`}
            >
              {isApproved ? (
                <CircleCheckIcon className="size-3 fill-emerald-500 text-background" />
              ) : (
                <ClockIcon className="size-3 fill-amber-500 text-background" />
              )}
              <span className="capitalize">
                {isApproved ? t("APPROVED") : t("PENDING")}
              </span>
            </Badge>
          )
        },
      },
      {
        id: "created_at",
        accessorFn: (review) => review.created_at,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_DATE")} />
        ),
        cell: ({ row }) => {
          const date = new Date(row.original.created_at)
          return (
            <span className="text-[11px] whitespace-nowrap text-muted-foreground">
              {new Intl.DateTimeFormat(locale, {
                year: "numeric",
                month: "short",
                day: "numeric",
              }).format(date)}
            </span>
          )
        },
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <ReviewRowActions
            review={row.original}
            locale={locale}
            onEdit={openEditReview}
            onDelete={setDeletingReview}
          />
        ),
      },
    ],
    [locale, t, openEditReview]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredReviews,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (review) => review.id,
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

  const selectFilter = (nextFilter: ReviewFilter) => {
    setFilter(nextFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const noReviews = reviews.length === 0
  const columnLabels: Record<string, string> = {
    product: t("COLUMN_PRODUCT"),
    rating: t("COLUMN_RATING"),
    content: t("COLUMN_CONTENT"),
    status: t("COLUMN_STATUS"),
    created_at: t("COLUMN_DATE"),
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
                {(["all", "approved", "pending"] as const).map((value) => (
                  <DropdownMenuItem
                    key={value}
                    onClick={() => selectFilter(value)}
                    className="flex cursor-pointer items-center justify-between"
                  >
                    <span>
                      {value === "all"
                        ? t("FILTER_ALL")
                        : value === "approved"
                          ? t("FILTER_APPROVED")
                          : t("FILTER_PENDING")}{" "}
                    </span>
                    <Badge
                      variant="secondary"
                      className="px-1 py-0 text-[10px]"
                    >
                      {value === "all"
                        ? reviews.length
                        : value === "approved"
                          ? approvedCount
                          : pendingCount}
                    </Badge>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>

          <div className="hidden h-8 shrink-0 items-center overflow-hidden rounded-full border border-input bg-background p-0.5 sm:inline-flex">
            {(["all", "approved", "pending"] as const).map((value) => (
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
                  : value === "approved"
                    ? t("FILTER_APPROVED")
                    : t("FILTER_PENDING")}

                <Badge
                  variant="secondary"
                  className="ms-1.5 rounded-full px-1.5 py-0 text-[10px]"
                >
                  {value === "all"
                    ? reviews.length
                    : value === "approved"
                      ? approvedCount
                      : pendingCount}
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
                    onClick={() => openEditReview(row.original)}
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
                    {noReviews ? t("NO_REVIEWS_FOUND") : t("NO_REVIEWS_MATCH")}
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
            htmlFor="reviews-rows-per-page"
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
              id="reviews-rows-per-page"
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
            size="icon"
            className="hidden size-8 sm:flex"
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
            size="icon"
            className="hidden size-8 sm:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage()}
            title={t("LAST_PAGE")}
          >
            <ChevronsRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("LAST_PAGE")}</span>
          </Button>
        </div>
      </div>

      <ReviewStatusDialog
        review={editingReview}
        open={statusDialogOpen}
        onOpenChange={(open) => {
          setStatusDialogOpen(open)
          if (!open) setEditingReview(null)
        }}
        onSaved={handleSaved}
      />

      <DeleteReviewDialog
        review={deletingReview}
        open={Boolean(deletingReview)}
        onOpenChange={(open) => {
          if (!open) setDeletingReview(null)
        }}
        onDeleted={handleDeleted}
      />
    </div>
  )
}
