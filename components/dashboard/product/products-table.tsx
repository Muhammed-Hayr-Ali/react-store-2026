"use client"

/**
 * @file components/dashboard/product/products-table.tsx
 * @role Client data table for managing store products, inventory stock, pricing currency, pack cost metadata, expiration alerts, and @dnd-kit column reordering.
 */

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { differenceInCalendarDays, parseISO } from "date-fns"
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core"
import {
  SortableContext,
  arrayMove,
  horizontalListSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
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
  type ColumnOrderState,
  type Header,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table"
import { toast } from "sonner"
import {
  ArrowDownIcon,
  ArrowUpDownIcon,
  ArrowUpIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CoinsIcon,
  DollarSignIcon,
  GripVerticalIcon,
  InfinityIcon,
  MoreHorizontalIcon,
  Columns3Icon,
  ChevronsLeftIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsRightIcon,
  ExternalLinkIcon,
  Trash2Icon,
  PencilIcon,
  CopyIcon,
  LinkIcon,
  RotateCcwIcon,
  SearchIcon,
  XIcon,
  FilterIcon,
  PlusIcon,
  PackageIcon,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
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
import { StorageImage } from "@/components/shared/storage-image"
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"

import type {
  AdminProductSummary,
  PricingCurrency,
} from "@/lib/actions/products/types"
import { duplicateProduct } from "@/lib/actions/products/mutations/duplicate"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { DeleteProductDialog } from "./delete-product-dialog"

const DEFAULT_HIDDEN_COLUMNS = ["nearest_expiration_date", "total_stock"]

const MOBILE_HIDDEN_COLUMNS = [
  "category_name",
  "brand_name",
  "pack_cost",
  "pricing_currency",
  "created_at",
]

const DEFAULT_COLUMN_ORDER = [
  "name",
  "category_name",
  "brand_name",
  "nearest_expiration_date",
  "total_stock",
  "pack_cost",
  "pricing_currency",
  "is_active",
  "created_at",
  "actions",
] as const

const MOVABLE_COLUMN_IDS = new Set([
  "name",
  "category_name",
  "brand_name",
  "nearest_expiration_date",
  "total_stock",
  "pack_cost",
  "pricing_currency",
  "is_active",
  "created_at",
])

const VALID_COLUMN_IDS = new Set<string>(DEFAULT_COLUMN_ORDER)

const PAGE_SIZE_OPTIONS = [10, 20, 30, 40, 50] as const
const TABLE_PREFS_STORAGE_KEY = "products_table_prefs_v1"

interface PersistedTablePrefs {
  sorting?: SortingState
  pageSize?: number
  columnVisibility?: VisibilityState
  columnOrder?: ColumnOrderState
}

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

function buildColumnVisibility(isMobileView: boolean): VisibilityState {
  const visibility: VisibilityState = {}
  DEFAULT_HIDDEN_COLUMNS.forEach((colId) => {
    visibility[colId] = false
  })
  MOBILE_HIDDEN_COLUMNS.forEach((colId) => {
    visibility[colId] = !isMobileView
  })
  return visibility
}

function normalizeColumnOrder(rawOrder: unknown): ColumnOrderState {
  const base = Array.isArray(rawOrder)
    ? rawOrder.filter(
        (id): id is string =>
          typeof id === "string" && MOVABLE_COLUMN_IDS.has(id)
      )
    : []

  const deduped = Array.from(new Set(base))
  for (const id of DEFAULT_COLUMN_ORDER) {
    if (id !== "actions" && !deduped.includes(id)) {
      deduped.push(id)
    }
  }
  return [...deduped, "actions"]
}

function readTablePrefsStorage(): PersistedTablePrefs | null {
  if (typeof window === "undefined") return null
  try {
    const rawValue = window.localStorage.getItem(TABLE_PREFS_STORAGE_KEY)
    if (!rawValue) return null

    const parsed = JSON.parse(rawValue) as Record<string, unknown>
    if (!parsed || typeof parsed !== "object") return null

    const prefs: PersistedTablePrefs = {}

    if (Array.isArray(parsed.sorting)) {
      const validSorting: SortingState = []
      for (const entry of parsed.sorting) {
        if (!entry || typeof entry !== "object") continue
        const row = entry as Record<string, unknown>
        if (
          typeof row.id === "string" &&
          VALID_COLUMN_IDS.has(row.id) &&
          row.id !== "actions" &&
          typeof row.desc === "boolean"
        ) {
          validSorting.push({ id: row.id, desc: row.desc })
        }
      }
      prefs.sorting = validSorting
    }

    if (
      typeof parsed.pageSize === "number" &&
      PAGE_SIZE_OPTIONS.includes(
        parsed.pageSize as (typeof PAGE_SIZE_OPTIONS)[number]
      )
    ) {
      prefs.pageSize = parsed.pageSize
    }

    if (parsed.columnVisibility && typeof parsed.columnVisibility === "object") {
      const validVisibility: VisibilityState = {}
      for (const [key, val] of Object.entries(
        parsed.columnVisibility as Record<string, unknown>
      )) {
        if (VALID_COLUMN_IDS.has(key) && typeof val === "boolean") {
          validVisibility[key] = val
        }
      }
      prefs.columnVisibility = validVisibility
    }

    if (Array.isArray(parsed.columnOrder)) {
      prefs.columnOrder = normalizeColumnOrder(parsed.columnOrder)
    }

    return prefs
  } catch {
    return null
  }
}

function writeTablePrefsStorage(prefs: PersistedTablePrefs): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(TABLE_PREFS_STORAGE_KEY, JSON.stringify(prefs))
  } catch {
    // Ignore localStorage quota/permission errors
  }
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminProductSummary, unknown>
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

function DraggableTableHead({
  header,
  dragHandleLabel,
}: {
  header: Header<AdminProductSummary, unknown>
  dragHandleLabel: string
}) {
  const isActions = header.column.id === "actions"
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: header.column.id,
    disabled: isActions,
  })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  return (
    <TableHead
      ref={setNodeRef}
      style={style}
      colSpan={header.colSpan}
      className={cn(
        "h-11 border-b border-border/50 bg-muted/35 px-4 text-xs font-medium text-muted-foreground",
        isDragging && "relative z-20 rounded-xl bg-background/95"
      )}
    >
      {header.isPlaceholder ? null : (
        <div className="flex items-center gap-1">
          {!isActions && (
            <button
              type="button"
              {...attributes}
              {...listeners}
              aria-label={dragHandleLabel}
              className="cursor-grab touch-none rounded-full p-0.5 text-muted-foreground/70 transition-colors hover:bg-muted hover:text-foreground active:cursor-grabbing"
            >
              <GripVerticalIcon className="size-3.5" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            {flexRender(header.column.columnDef.header, header.getContext())}
          </div>
        </div>
      )}
    </TableHead>
  )
}

interface ProductsTableProps {
  data: AdminProductSummary[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

export function ProductsTable({
  data: initialData,
  initialIsMobile = false,
  header,
}: ProductsTableProps) {
  const t = useTranslations("ProductsManagement")
  const locale = useLocale()
  const format = useFormatter()
  const translateActionError = useActionErrorTranslator()
  const isMobile = useIsMobile()
  const router = useRouter()
  const [isRefreshing, startRefreshTransition] = React.useTransition()

  const [data, setData] = React.useState<AdminProductSummary[]>(
    () => initialData
  )
  const [currentTab, setCurrentTab] = React.useState<
    "all" | "active" | "low-stock"
  >("all")
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isPrefsReady, setIsPrefsReady] = React.useState(false)

  const tableScrollRef = React.useRef<HTMLDivElement | null>(null)
  const pendingScrollRef = React.useRef<SavedScrollPosition | null>(null)
  const hasHydratedPrefsRef = React.useRef(false)
  const prevIsMobileRef = React.useRef(initialIsMobile)

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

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
      if (currentTab === "active" && !item.is_active) return false
      if (currentTab === "low-stock" && !item.is_low_stock) return false

      if (!searchQuery.trim()) return true
      const q = searchQuery.toLowerCase().trim()
      const name = (item.name || "").toLowerCase()
      const category = (item.category_name || "").toLowerCase()
      const brand = (item.brand_name || "").toLowerCase()
      const slug = (item.slug || "").toLowerCase()
      const currency = normalizePricingCurrency(
        item.pricing_currency
      ).toLowerCase()

      return (
        name.includes(q) ||
        category.includes(q) ||
        brand.includes(q) ||
        slug.includes(q) ||
        currency.includes(q)
      )
    })
  }, [data, currentTab, searchQuery])

  const hasActiveFilters = currentTab !== "all" || Boolean(searchQuery.trim())

  const resetFilters = React.useCallback(() => {
    setCurrentTab("all")
    setSearchQuery("")
  }, [])

  const activeCount = React.useMemo(
    () => data.filter((item) => item.is_active).length,
    [data]
  )
  const lowStockCount = React.useMemo(
    () => data.filter((item) => item.is_low_stock).length,
    [data]
  )

  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => buildColumnVisibility(initialIsMobile))

  const [columnOrder, setColumnOrder] = React.useState<ColumnOrderState>(() => [
    ...DEFAULT_COLUMN_ORDER,
  ])

  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    []
  )
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: initialIsMobile ? 20 : 10,
  })

  React.useEffect(() => {
    const saved = readTablePrefsStorage()
    if (saved) {
      if (saved.sorting) {
        setSorting(saved.sorting)
      }
      if (saved.columnVisibility) {
        setColumnVisibility((prev) => ({
          ...prev,
          ...saved.columnVisibility,
        }))
      }
      if (saved.columnOrder) {
        setColumnOrder(normalizeColumnOrder(saved.columnOrder))
      }
      if (saved.pageSize) {
        setPagination((prev) => ({
          ...prev,
          pageSize: saved.pageSize!,
          pageIndex: 0,
        }))
      }
    }
    hasHydratedPrefsRef.current = true
    setIsPrefsReady(true)
  }, [])

  React.useEffect(() => {
    if (!hasHydratedPrefsRef.current) return
    writeTablePrefsStorage({
      sorting,
      pageSize: pagination.pageSize,
      columnVisibility,
      columnOrder: normalizeColumnOrder(columnOrder),
    })
  }, [sorting, pagination.pageSize, columnVisibility, columnOrder])

  React.useEffect(() => {
    if (prevIsMobileRef.current === isMobile) return
    prevIsMobileRef.current = isMobile

    const saved = readTablePrefsStorage()
    if (!saved?.columnVisibility) {
      setColumnVisibility((prev) => {
        const nextVisibility: VisibilityState = { ...prev }
        MOBILE_HIDDEN_COLUMNS.forEach((colId) => {
          nextVisibility[colId] = !isMobile
        })
        return nextVisibility
      })
    }

    if (!saved?.pageSize) {
      setPagination((prev) => ({
        ...prev,
        pageSize: isMobile ? 20 : 10,
        pageIndex: 0,
      }))
    }
  }, [isMobile])

  const columns = React.useMemo<ColumnDef<AdminProductSummary>[]>(
    () => [
      {
        id: "name",
        accessorKey: "name",
        enableHiding: false,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_PRODUCT")} />
        ),
        cell: ({ row }) => {
          const product = row.original
          const productRecord = product as AdminProductSummary & {
            default_image_url?: string | null
            image_url?: string | null
          }
          const imageSrc =
            productRecord.default_image_url ?? productRecord.image_url ?? null
          const packHint =
            product.units_per_pack && product.units_per_pack > 1
              ? `${product.units_per_pack}x`
              : null
          return (
            <div className="flex items-center gap-2.5">
              <div className="relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-muted/70 text-foreground">
                {imageSrc ? (
                  <StorageImage
                    src={imageSrc}
                    bucket="public"
                    alt={product.name}
                    fill
                    sizes="36px"
                    className="size-full object-contain"
                  />
                ) : (
                  <PackageIcon className="size-4 text-primary" />
                )}
              </div>
              <div className="flex max-w-xs min-w-0 flex-col gap-0.5 sm:max-w-md">
                <Link
                  href={`/dashboard/products/${product.slug}/edit`}
                  onClick={(e) => e.stopPropagation()}
                  className="truncate text-sm font-medium text-foreground transition-colors hover:text-primary hover:underline"
                >
                  {product.name}
                </Link>
                <span className="hidden truncate font-mono text-[11px] text-muted-foreground sm:flex">
                  /{product.slug}
                  {packHint ? ` · ${packHint}` : ""}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "category_name",
        accessorKey: "category_name",
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CATEGORY")} />
        ),
        cell: ({ row }) => (
          <Badge
            variant="secondary"
            className="rounded-full bg-muted/70 px-2.5 py-0.5 text-[11px] font-normal text-muted-foreground"
          >
            {row.original.category_name || "—"}
          </Badge>
        ),
      },
      {
        id: "brand_name",
        accessorKey: "brand_name",
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_BRAND")} />
        ),
        cell: ({ row }) => (
          <span className="text-xs font-normal text-foreground">
            {row.original.brand_name || "—"}
          </span>
        ),
      },
      {
        id: "nearest_expiration_date",
        accessorKey: "nearest_expiration_date",
        enableHiding: true,
        header: () => (
          <div className="text-center">{t("COLUMN_EXPIRATION_DATE")}</div>
        ),
        cell: ({ row }) => {
          const expirationDate = row.original.nearest_expiration_date
          if (!expirationDate) {
            return (
              <div className="flex justify-center text-muted-foreground">
                <span
                  role="img"
                  aria-label={t("NO_EXPIRATION")}
                  title={t("NO_EXPIRATION")}
                >
                  <InfinityIcon className="size-4" aria-hidden="true" />
                </span>
              </div>
            )
          }

          const daysUntilExpiration = differenceInCalendarDays(
            parseISO(expirationDate),
            new Date()
          )
          const expirationBadgeClass =
            daysUntilExpiration < 0
              ? "bg-destructive/12 text-destructive dark:text-red-400"
              : daysUntilExpiration <= 7
                ? "bg-red-500/12 text-red-700 dark:text-red-400"
                : daysUntilExpiration <= 30
                  ? "bg-orange-500/12 text-orange-700 dark:text-orange-400"
                  : daysUntilExpiration <= 90
                    ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                    : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"

          return (
            <div className="flex justify-center text-xs tabular-nums">
              <Badge
                variant="outline"
                className={cn(
                  "rounded-full border-transparent px-2.5 py-0.5 text-[11px] font-medium",
                  expirationBadgeClass
                )}
              >
                <time dateTime={expirationDate}>{expirationDate}</time>
              </Badge>
            </div>
          )
        },
      },
      {
        id: "total_stock",
        accessorKey: "total_stock",
        enableHiding: true,
        header: ({ column }) => (
          <div className="flex justify-center">
            <SortableHeader column={column} label={t("COLUMN_STOCK")} />
          </div>
        ),
        cell: ({ row }) => {
          const stock = row.original.total_stock
          const isLow = row.original.is_low_stock
          return (
            <div className="text-center tabular-nums">
              <span
                className={cn(
                  "inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium",
                  isLow
                    ? "bg-amber-500/12 text-amber-700 dark:text-amber-400"
                    : "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                )}
              >
                {stock}
              </span>
            </div>
          )
        },
      },
      {
        id: "pack_cost",
        accessorFn: (row) => row.pack_cost ?? -1,
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_PACK_COST")} />
        ),
        cell: ({ row }) => {
          const packCost = row.original.pack_cost
          if (packCost == null) {
            return <span className="text-xs text-muted-foreground">—</span>
          }

          const unitsPerPack = row.original.units_per_pack
          const currency = normalizePricingCurrency(
            row.original.pricing_currency
          )

          return (
            <div className="flex items-center gap-1.5 text-xs font-normal tabular-nums">
              <span>{String(packCost / 100)}</span>
              <span className="font-mono text-[10px] text-muted-foreground">
                {currency}
              </span>
              {unitsPerPack && unitsPerPack > 1 && (
                <span className="text-[11px] text-muted-foreground">
                  ({unitsPerPack})
                </span>
              )}
            </div>
          )
        },
      },
      {
        id: "pricing_currency",
        accessorFn: (row) => normalizePricingCurrency(row.pricing_currency),
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader
            column={column}
            label={t("COLUMN_PRICING_CURRENCY")}
          />
        ),
        cell: ({ row }) => {
          const currency = normalizePricingCurrency(
            row.original.pricing_currency
          )
          const isUsd = currency === "USD"
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                isUsd
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"
                  : "bg-muted/70 text-foreground/80"
              )}
            >
              {isUsd ? (
                <DollarSignIcon className="size-3 shrink-0" aria-hidden="true" />
              ) : (
                <CoinsIcon className="size-3 shrink-0" aria-hidden="true" />
              )}
              <span>{isUsd ? t("CURRENCY_USD") : t("CURRENCY_SYP")}</span>
            </Badge>
          )
        },
      },
      {
        id: "is_active",
        accessorFn: (row) => (row.is_active ? 1 : 0),
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const isActive = row.original.is_active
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
              <span className="capitalize">
                {isActive ? t("STATUS_ACTIVE") : t("STATUS_INACTIVE")}
              </span>
            </Badge>
          )
        },
      },
      {
        id: "created_at",
        accessorFn: (row) => {
          const record = row as AdminProductSummary & {
            created_at?: string | null
          }
          return record.created_at ? new Date(record.created_at).getTime() : 0
        },
        enableHiding: true,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_CREATED_AT")} />
        ),
        cell: ({ row }) => {
          const record = row.original as AdminProductSummary & {
            created_at?: string | null
          }
          if (!record.created_at) {
            return <span className="text-xs text-muted-foreground">—</span>
          }
          const parsed = new Date(record.created_at)
          if (Number.isNaN(parsed.getTime())) {
            return <span className="text-xs text-muted-foreground">—</span>
          }
          return (
            <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
              {format.dateTime(parsed, {
                dateStyle: "short",
                timeStyle: "short",
                numberingSystem: "latn",
              })}
            </span>
          )
        },
      },
      {
        id: "actions",
        header: () => null,
        enableHiding: false,
        cell: ({ row }) => (
          <div
            className="flex items-center justify-end"
            onClick={(e) => e.stopPropagation()}
          >
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  className="flex size-8 rounded-full text-muted-foreground hover:bg-muted/70 data-[state=open]:bg-muted"
                  size="icon"
                >
                  <MoreHorizontalIcon className="size-4" />
                  <span className="sr-only">{t("ACTIONS_LABEL")}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className="w-44 rounded-2xl text-xs"
              >
                <DropdownMenuItem asChild className="rounded-xl">
                  <Link
                    href={`/product/${row.original.slug}`}
                    target="_blank"
                    className="flex cursor-pointer items-center"
                  >
                    <ExternalLinkIcon className="me-2 size-3.5" />
                    {t("VIEW_IN_STORE")}
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem asChild className="rounded-xl">
                  <Link
                    href={`/dashboard/products/${row.original.slug}/edit`}
                    className="flex cursor-pointer items-center"
                  >
                    <PencilIcon className="me-2 size-3.5" />
                    {t("EDIT_PRODUCT")}
                  </Link>
                </DropdownMenuItem>

                <DropdownMenuItem
                  className="cursor-pointer rounded-xl"
                  onClick={() => {
                    toast.promise(duplicateProduct(row.original.id), {
                      loading: t("DUPLICATING_PRODUCT"),
                      success: (res) => {
                        if (!res.success) {
                          throw new Error(translateActionError(res.error))
                        }
                        captureScrollPosition()
                        startRefreshTransition(() => {
                          router.refresh()
                        })
                        return t("PRODUCT_DUPLICATED_SUCCESS")
                      },
                      error: (err: unknown) =>
                        err instanceof Error && err.message
                          ? err.message
                          : t("FAILED_TO_DUPLICATE"),
                    })
                  }}
                >
                  <CopyIcon className="me-2 size-3.5" />
                  {t("DUPLICATE_PRODUCT")}
                </DropdownMenuItem>

                <DropdownMenuItem
                  className="cursor-pointer rounded-xl"
                  onClick={() => {
                    navigator.clipboard.writeText(
                      `${window.location.origin}/product/${row.original.slug}`
                    )
                    toast.success(t("LINK_COPIED_SUCCESS"))
                  }}
                >
                  <LinkIcon className="me-2 size-3.5" />
                  {t("COPY_STORE_LINK")}
                </DropdownMenuItem>

                <DropdownMenuSeparator />
                <DeleteProductDialog
                  productId={row.original.id}
                  productName={row.original.name}
                  onDeleted={(deletedId) => {
                    captureScrollPosition()
                    setData((prev) =>
                      prev.filter((item) => item.id !== deletedId)
                    )
                    startRefreshTransition(() => {
                      router.refresh()
                    })
                  }}
                >
                  <DropdownMenuItem
                    onSelect={(e) => e.preventDefault()}
                    className="cursor-pointer rounded-xl text-destructive focus:bg-destructive/10 focus:text-destructive"
                  >
                    <Trash2Icon className="me-2 size-3.5" />
                    <span>{t("DELETE_PRODUCT")}</span>
                  </DropdownMenuItem>
                </DeleteProductDialog>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        ),
      },
    ],
    [t, locale, format, translateActionError, router, captureScrollPosition]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: filteredData,
    columns,
    state: {
      sorting,
      columnVisibility,
      columnOrder,
      columnFilters,
      pagination,
    },
    getRowId: (row) => row.id,
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnOrderChange: setColumnOrder,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })

  const handleColumnDragEnd = React.useCallback((event: DragEndEvent) => {
    const { active, over } = event
    if (!over || active.id === over.id) return

    const activeId = String(active.id)
    const overId = String(over.id)
    if (!MOVABLE_COLUMN_IDS.has(activeId) || !MOVABLE_COLUMN_IDS.has(overId)) {
      return
    }

    setColumnOrder((prev) => {
      const normalized = normalizeColumnOrder(prev)
      const movable = normalized.filter((id) => id !== "actions")
      const oldIndex = movable.indexOf(activeId)
      const newIndex = movable.indexOf(overId)
      if (oldIndex === -1 || newIndex === -1) return normalized
      return [...arrayMove(movable, oldIndex, newIndex), "actions"]
    })
  }, [])

  const sortableColumnIds = React.useMemo(
    () => normalizeColumnOrder(columnOrder).filter((id) => id !== "actions"),
    [columnOrder]
  )

  const pageCount = table.getPageCount()
  React.useEffect(() => {
    if (pageCount > 0 && pagination.pageIndex >= pageCount) {
      setPagination((current) => ({ ...current, pageIndex: pageCount - 1 }))
    }
  }, [pageCount, pagination.pageIndex])

  const columnLabelsMap: Record<string, string> = {
    name: t("COLUMN_PRODUCT"),
    category_name: t("COLUMN_CATEGORY"),
    brand_name: t("COLUMN_BRAND"),
    nearest_expiration_date: t("COLUMN_EXPIRATION_DATE"),
    total_stock: t("COLUMN_STOCK"),
    pack_cost: t("COLUMN_PACK_COST"),
    pricing_currency: t("COLUMN_PRICING_CURRENCY"),
    is_active: t("COLUMN_STATUS"),
    created_at: t("COLUMN_CREATED_AT"),
  }

  const filterTabs = [
    ["all", t("FILTER_ALL"), data.length],
    ["active", t("FILTER_ACTIVE"), activeCount],
    ["low-stock", t("FILTER_LOW_STOCK"), lowStockCount],
  ] as const

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      {!isPrefsReady ? (
        <div className="w-full overflow-hidden rounded-3xl bg-background p-4">
          <div className="space-y-3">
            <div className="h-9 w-full animate-pulse rounded-full bg-muted/60" />
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-11 w-full animate-pulse rounded-2xl bg-muted/40"
              />
            ))}
          </div>
        </div>
      ) : (
        <div
          className={cn(
            "overflow-hidden rounded-3xl bg-background transition-opacity",
            isRefreshing && "opacity-70"
          )}
        >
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
                      (column) =>
                        typeof column.accessorFn !== "undefined" &&
                        column.getCanHide()
                    )
                    .map((column) => (
                      <DropdownMenuCheckboxItem
                        key={column.id}
                        checked={column.getIsVisible()}
                        onCheckedChange={(value) =>
                          column.toggleVisibility(Boolean(value))
                        }
                        className="rounded-xl"
                      >
                        {columnLabelsMap[column.id] || column.id}
                      </DropdownMenuCheckboxItem>
                    ))}
                </DropdownMenuContent>
              </DropdownMenu>

              <Link href="/dashboard/products/create">
                <Button
                  variant="default"
                  size="icon"
                  className="size-9 rounded-full shadow-none sm:hidden"
                  title={t("ADD_PRODUCT")}
                >
                  <PlusIcon className="size-3.5" />
                  <span className="sr-only">{t("ADD_PRODUCT")}</span>
                </Button>
                <Button
                  variant="default"
                  size="sm"
                  className="hidden h-9 gap-1.5 rounded-full px-4 text-xs shadow-none sm:inline-flex"
                >
                  <PlusIcon className="size-3.5" />
                  <span>{t("ADD_PRODUCT")}</span>
                </Button>
              </Link>
            </div>
          </div>

          <div
            ref={tableScrollRef}
            className="overflow-x-auto [overflow-anchor:none]"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleColumnDragEnd}
            >
              <Table className="w-full border-separate border-spacing-0">
                <TableHeader>
                  {table.getHeaderGroups().map((headerGroup) => (
                    <TableRow
                      key={headerGroup.id}
                      className="hover:bg-transparent"
                    >
                      <SortableContext
                        items={sortableColumnIds}
                        strategy={horizontalListSortingStrategy}
                      >
                        {headerGroup.headers.map((header) => (
                          <DraggableTableHead
                            key={header.id}
                            header={header}
                            dragHandleLabel={
                              columnLabelsMap[header.column.id] ||
                              header.column.id
                            }
                          />
                        ))}
                      </SortableContext>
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
                            `/dashboard/products/${row.original.slug}/edit`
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
                        className="h-32 text-center text-xs text-muted-foreground"
                      >
                        {t("NO_PRODUCTS_FOUND")}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </DndContext>
          </div>
        </div>
      )}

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
            onValueChange={(value) =>
              setPagination((prev) => ({
                ...prev,
                pageSize: Number(value),
                pageIndex: 0,
              }))
            }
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
                {PAGE_SIZE_OPTIONS.map((pageSize) => (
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

export { ProductsTable as DataTable }