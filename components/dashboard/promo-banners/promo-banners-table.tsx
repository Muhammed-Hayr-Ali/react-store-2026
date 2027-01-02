"use client"

/**
 * @file components/dashboard/promo-banners/promo-banners-table.tsx
 * @role Client data table for managing promotional banners, schedules, and display statuses in the admin dashboard.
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
  CalendarClockIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  Columns3Icon,
  FilterIcon,
  MegaphoneIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  RotateCcwIcon,
  SearchIcon,
  ToggleLeftIcon,
  ToggleRightIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Can } from "@/components/shared/can"
import { StorageImage } from "@/components/shared/storage-image"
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
import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  togglePromoBannerStatus,
  type AdminPromoBannerSummary,
  type PromoBanner,
} from "@/lib/actions/promo-banners"
import { PERMISSIONS } from "@/lib/actions/role"
import { getSiteAssetUrl } from "@/lib/actions/storage/public-url"

import { DeletePromoBannerDialog } from "./delete-promo-banner-dialog"
import { PromoBannerForm } from "./promo-banner-form"

type PromoBannerFilter = "all" | "active" | "scheduled" | "expired" | "inactive"
type PromoBannerStatus = Exclude<PromoBannerFilter, "all">

const HIDEABLE_COLUMNS = ["priority", "schedule", "cta"]
const PROMO_BANNERS_TABLE_ACCENT = "bg-amber-600"

interface SavedScrollPosition {
  windowY: number
  containerLeft: number
  containerTop: number
}

function resolveBannerImageSrc(
  imageUrl: string | null | undefined
): string | null {
  if (!imageUrl) return null
  if (/^https?:\/\//i.test(imageUrl) || imageUrl.startsWith("/")) {
    return imageUrl
  }
  return getSiteAssetUrl(imageUrl) ?? imageUrl
}

function SortableHeader({
  column,
  label,
}: {
  column: Column<AdminPromoBannerSummary, unknown>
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

interface PromoBannersTableProps {
  initialBanners: AdminPromoBannerSummary[]
  initialIsMobile?: boolean
  header?: React.ReactNode
}

interface PromoBannerRowActionsProps {
  banner: AdminPromoBannerSummary
  onEdit: (banner: AdminPromoBannerSummary) => void
  onDelete: (banner: AdminPromoBannerSummary) => void
  onToggle: (banner: AdminPromoBannerSummary) => void
}

function getPromoBannerStatus(
  banner: AdminPromoBannerSummary,
  now: number
): PromoBannerStatus {
  if (!banner.is_active) return "inactive"
  if (banner.starts_at && new Date(banner.starts_at).getTime() > now) {
    return "scheduled"
  }
  if (banner.ends_at && new Date(banner.ends_at).getTime() <= now) {
    return "expired"
  }
  return "active"
}

function PromoBannerRowActions({
  banner,
  onEdit,
  onDelete,
  onToggle,
}: PromoBannerRowActionsProps) {
  const t = useTranslations("PromoBannersManagement")

  return (
    <Can permission={PERMISSIONS.MANAGE_PROMO_BANNERS}>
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
          <DropdownMenuContent align="end" className="w-44 rounded-2xl text-xs">
            <DropdownMenuItem
              onClick={() => onEdit(banner)}
              className="cursor-pointer rounded-xl"
            >
              <PencilIcon className="me-2 size-3.5" />
              {t("EDIT_ACTION")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onClick={() => onToggle(banner)}
              className="cursor-pointer rounded-xl"
            >
              {banner.is_active ? (
                <ToggleLeftIcon className="me-2 size-3.5" />
              ) : (
                <ToggleRightIcon className="me-2 size-3.5" />
              )}
              {banner.is_active ? t("DEACTIVATE_ACTION") : t("ACTIVATE_ACTION")}
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => onDelete(banner)}
              className="cursor-pointer rounded-xl text-destructive focus:text-destructive"
            >
              <Trash2Icon className="me-2 size-3.5" />
              {t("DELETE_ACTION")}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </Can>
  )
}

function formatSchedule(
  banner: AdminPromoBannerSummary,
  locale: string,
  t: ReturnType<typeof useTranslations<"PromoBannersManagement">>
): string {
  if (!banner.starts_at && !banner.ends_at) return t("ALWAYS_ACTIVE")
  const formatDate = (date: string): string =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(date))
  const startsAt = banner.starts_at
    ? formatDate(banner.starts_at)
    : t("NO_START_DATE")
  const endsAt = banner.ends_at ? formatDate(banner.ends_at) : t("NO_END_DATE")
  return `${startsAt} → ${endsAt}`
}

export function PromoBannersTable({
  initialBanners,
  initialIsMobile = false,
  header,
}: PromoBannersTableProps) {
  const locale = useLocale()
  const errorT = useTranslations("ActionErrors")
  const t = useTranslations("PromoBannersManagement")
  const isMobile = useIsMobile()
  const [banners, setBanners] =
    React.useState<AdminPromoBannerSummary[]>(initialBanners)
  const [now, setNow] = React.useState<number>(() => Date.now())
  const [search, setSearch] = React.useState("")
  const [filter, setFilter] = React.useState<PromoBannerFilter>("all")
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [columnVisibility, setColumnVisibility] =
    React.useState<VisibilityState>(() => {
      const initial: VisibilityState = {}
      HIDEABLE_COLUMNS.forEach((column: string) => {
        initial[column] = !initialIsMobile
      })
      return initial
    })
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: initialIsMobile ? 20 : 10,
  })
  const [formOpen, setFormOpen] = React.useState(false)
  const [editingBanner, setEditingBanner] = React.useState<PromoBanner | null>(
    null
  )
  const [deletingBanner, setDeletingBanner] =
    React.useState<PromoBanner | null>(null)
  const [isPending, startTransition] = React.useTransition()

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
  }, [banners])

  React.useEffect(() => {
    const intervalId = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  React.useEffect(() => {
    setColumnVisibility((current: VisibilityState) => {
      const next: VisibilityState = { ...current }
      HIDEABLE_COLUMNS.forEach((column: string) => {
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

  const counts = React.useMemo(
    () => ({
      all: banners.length,
      active: banners.filter(
        (banner: AdminPromoBannerSummary) =>
          getPromoBannerStatus(banner, now) === "active"
      ).length,
      scheduled: banners.filter(
        (banner: AdminPromoBannerSummary) =>
          getPromoBannerStatus(banner, now) === "scheduled"
      ).length,
      expired: banners.filter(
        (banner: AdminPromoBannerSummary) =>
          getPromoBannerStatus(banner, now) === "expired"
      ).length,
      inactive: banners.filter(
        (banner: AdminPromoBannerSummary) =>
          getPromoBannerStatus(banner, now) === "inactive"
      ).length,
    }),
    [banners, now]
  )

  const tableData = React.useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return banners.filter((banner: AdminPromoBannerSummary) => {
      const status = getPromoBannerStatus(banner, now)
      if (filter !== "all" && status !== filter) return false
      if (!query) return true
      return [
        banner.title,
        banner.title_ar,
        banner.badge_text,
        banner.badge_text_ar,
        banner.cta_label,
        banner.cta_label_ar,
        banner.cta_href,
      ]
        .filter((value: string | null) => Boolean(value))
        .some((value: string | null) =>
          value!.toLocaleLowerCase().includes(query)
        )
    })
  }, [banners, filter, now, search])

  const hasActiveFilters = filter !== "all" || Boolean(search.trim())

  const resetFilters = React.useCallback(() => {
    setFilter("all")
    setSearch("")
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }, [])

  const openEditBanner = React.useCallback(
    (banner: AdminPromoBannerSummary) => {
      setEditingBanner(banner)
      setFormOpen(true)
    },
    []
  )

  const handleSaved = (savedBanner: PromoBanner): void => {
    captureScrollPosition()
    setBanners((current: AdminPromoBannerSummary[]) => {
      const exists = current.some(
        (banner: AdminPromoBannerSummary) => banner.id === savedBanner.id
      )
      const next = exists
        ? current.map((banner: AdminPromoBannerSummary) =>
            banner.id === savedBanner.id ? savedBanner : banner
          )
        : [...current, savedBanner]
      return next.sort(
        (left: AdminPromoBannerSummary, right: AdminPromoBannerSummary) =>
          right.priority - left.priority ||
          right.created_at.localeCompare(left.created_at)
      )
    })
  }

  const handleToggle = React.useCallback(
    (banner: AdminPromoBannerSummary): void => {
      startTransition(async () => {
        const result = await togglePromoBannerStatus({
          id: banner.id,
          is_active: !banner.is_active,
        })
        if (!result.success) {
          toast.error(errorT(getActionErrorKey(result.error)))
          return
        }

        captureScrollPosition()
        setBanners((current: AdminPromoBannerSummary[]) => {
          const next = current.map((item: AdminPromoBannerSummary) =>
            item.id === result.data.id ? result.data : item
          )
          return next.sort(
            (left: AdminPromoBannerSummary, right: AdminPromoBannerSummary) =>
              right.priority - left.priority ||
              right.created_at.localeCompare(left.created_at)
          )
        })
        toast.success(
          result.data.is_active
            ? t("ACTIVATE_SUCCESS")
            : t("DEACTIVATE_SUCCESS")
        )
      })
    },
    [captureScrollPosition, errorT, t]
  )

  const handleDeleted = (deletedBanner: PromoBanner): void => {
    captureScrollPosition()
    setBanners((current: AdminPromoBannerSummary[]) =>
      current.filter(
        (banner: AdminPromoBannerSummary) => banner.id !== deletedBanner.id
      )
    )
  }

  const columns = React.useMemo<ColumnDef<AdminPromoBannerSummary>[]>(
    () => [
      {
        id: "banner",
        accessorFn: (banner: AdminPromoBannerSummary) =>
          locale === "ar" ? banner.title_ar || banner.title : banner.title,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_BANNER")} />
        ),
        enableHiding: false,
        cell: ({ row }) => {
          const banner = row.original
          const imageSrc = resolveBannerImageSrc(banner.image_url)
          return (
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={cn(
                  "relative flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full",
                  imageSrc ? "bg-muted/70" : PROMO_BANNERS_TABLE_ACCENT
                )}
              >
                {imageSrc ? (
                  <StorageImage
                    src={imageSrc}
                    bucket="public"
                    alt={banner.image_alt || banner.title}
                    fill
                    sizes="36px"
                    className="size-full object-cover"
                  />
                ) : (
                  <MegaphoneIcon className="size-4 text-white" />
                )}
              </div>
              <div className="flex min-w-0 flex-col items-start gap-0.5">
                <span
                  dir={locale === "ar" ? "rtl" : "ltr"}
                  className="truncate text-sm font-medium text-foreground"
                >
                  {locale === "ar"
                    ? banner.title_ar || banner.title
                    : banner.title}
                </span>
                <span className="flex min-w-0 items-center gap-1">
                  {banner.badge_text && (
                    <Badge
                      variant="secondary"
                      className="max-w-32 truncate rounded-full px-2 py-0 text-[10px] font-normal"
                    >
                      {locale === "ar"
                        ? banner.badge_text_ar || banner.badge_text
                        : banner.badge_text}
                    </Badge>
                  )}
                </span>
              </div>
            </div>
          )
        },
      },
      {
        id: "priority",
        accessorFn: (banner: AdminPromoBannerSummary) => banner.priority,
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_PRIORITY")} />
        ),
        cell: ({ row }) => (
          <span className="inline-flex h-6 min-w-7 items-center justify-center rounded-full bg-muted/60 px-2 font-mono text-xs font-medium text-muted-foreground tabular-nums">
            {row.original.priority}
          </span>
        ),
      },
      {
        id: "schedule",
        header: t("COLUMN_SCHEDULE"),
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <CalendarClockIcon className="size-3.5 shrink-0" />
            <span className="max-w-56 truncate">
              {formatSchedule(row.original, locale, t)}
            </span>
          </div>
        ),
      },
      {
        id: "status",
        accessorFn: (banner: AdminPromoBannerSummary) =>
          getPromoBannerStatus(banner, now),
        header: ({ column }) => (
          <SortableHeader column={column} label={t("COLUMN_STATUS")} />
        ),
        cell: ({ row }) => {
          const status = getPromoBannerStatus(row.original, now)
          const isActive = status === "active"
          const isInactive = status === "inactive"
          return (
            <Badge
              variant="outline"
              className={cn(
                "gap-1.5 truncate rounded-full border-transparent px-2.5 py-1 text-[11px] leading-none font-medium",
                isActive
                  ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                  : isInactive
                    ? "bg-destructive/12 text-destructive"
                    : "bg-amber-500/12 text-amber-700 dark:text-amber-400"
              )}
            >
              {isActive ? (
                <CircleCheckIcon className="size-3.5 fill-emerald-500 text-background" />
              ) : (
                <CircleAlertIcon
                  className={cn(
                    "size-3.5",
                    isInactive
                      ? "fill-destructive text-background"
                      : "fill-amber-500 text-background"
                  )}
                />
              )}
              <span>{t(`STATUS_${status.toUpperCase()}`)}</span>
            </Badge>
          )
        },
      },
      {
        id: "cta",
        header: t("COLUMN_CTA_LINK"),
        cell: ({ row }) => {
          const banner = row.original
          const ctaLabel =
            locale === "ar"
              ? banner.cta_label_ar || banner.cta_label
              : banner.cta_label
          return (
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-xs font-medium text-foreground">
                {ctaLabel || t("NO_CTA_LABEL")}
              </span>
              <span
                dir="ltr"
                className="max-w-48 truncate font-mono text-[11px] text-muted-foreground"
              >
                {banner.cta_href || t("NO_CTA_LINK")}
              </span>
            </div>
          )
        },
      },
      {
        id: "actions",
        header: () => null,
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => (
          <PromoBannerRowActions
            banner={row.original}
            onEdit={openEditBanner}
            onDelete={(item: AdminPromoBannerSummary) =>
              setDeletingBanner(item)
            }
            onToggle={handleToggle}
          />
        ),
      },
    ],
    [handleToggle, locale, now, t, openEditBanner]
  )

  const table = useReactTable({
    autoResetPageIndex: false,
    data: tableData,
    columns,
    state: { sorting, columnVisibility, pagination },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onPaginationChange: setPagination,
    getRowId: (banner: AdminPromoBannerSummary) => banner.id,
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

  const selectFilter = (nextFilter: PromoBannerFilter): void => {
    setFilter(nextFilter)
    setPagination((current) => ({ ...current, pageIndex: 0 }))
  }

  const filters: PromoBannerFilter[] = [
    "all",
    "active",
    "scheduled",
    "expired",
    "inactive",
  ]
  const columnLabels: Record<string, string> = {
    priority: t("COLUMN_PRIORITY"),
    schedule: t("COLUMN_SCHEDULE"),
    status: t("COLUMN_STATUS"),
    cta: t("COLUMN_CTA_LINK"),
  }

  return (
    <div className="w-full max-w-none space-y-3 rounded-[2rem] bg-muted/60 p-2 sm:p-3 md:p-4">
      {header && <div className="px-1">{header}</div>}

      <div
        className={cn(
          "overflow-hidden rounded-3xl bg-background transition-opacity",
          isPending && "opacity-70"
        )}
      >
        <div className="flex flex-nowrap items-center gap-2 border-b border-border/50 px-3 py-3 sm:px-4">
          <div className="relative min-w-0 flex-1">
            <SearchIcon className="absolute inset-s-3.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(event: React.ChangeEvent<HTMLInputElement>) => {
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
                  {filters.map((value: PromoBannerFilter) => (
                    <DropdownMenuItem
                      key={value}
                      onClick={() => selectFilter(value)}
                      className="flex cursor-pointer items-center justify-between rounded-xl"
                    >
                      <span>{t(`FILTER_${value.toUpperCase()}`)}</span>
                      <Badge
                        variant="secondary"
                        className="rounded-full px-1.5 py-0 text-[10px]"
                      >
                        {counts[value]}
                      </Badge>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="hidden h-9 shrink-0 items-center rounded-full bg-muted/60 p-1 sm:inline-flex">
              {filters.map((value: PromoBannerFilter) => (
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
                  {t(`FILTER_${value.toUpperCase()}`)}
                  <span
                    className={cn(
                      "ms-1.5 rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                      filter === value
                        ? "bg-background/20 text-background"
                        : "bg-background/80 text-muted-foreground"
                    )}
                  >
                    {counts[value]}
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
                className="w-44 rounded-2xl text-xs"
              >
                {table
                  .getAllColumns()
                  .filter((column) => column.getCanHide())
                  .map((column) => (
                    <DropdownMenuCheckboxItem
                      key={column.id}
                      checked={column.getIsVisible()}
                      onCheckedChange={(visible: boolean) =>
                        column.toggleVisibility(Boolean(visible))
                      }
                      className="rounded-xl"
                    >
                      {columnLabels[column.id] ?? column.id}
                    </DropdownMenuCheckboxItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <Can permission={PERMISSIONS.MANAGE_PROMO_BANNERS}>
              <PromoBannerForm
                open={formOpen}
                banner={editingBanner}
                onOpenChange={setFormOpen}
                onSaved={handleSaved}
                trigger={
                  <Button
                    type="button"
                    onClick={() => setEditingBanner(null)}
                    size="sm"
                    className="size-9 shrink-0 gap-1.5 rounded-full p-0 text-xs shadow-none sm:w-auto sm:px-4"
                    title={t("CREATE_BANNER")}
                  >
                    <PlusIcon className="size-3.5" />
                    <span className="sr-only sm:not-sr-only">
                      {t("CREATE_BANNER")}
                    </span>
                  </Button>
                }
              />
            </Can>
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
                    onClick={() => openEditBanner(row.original)}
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
                    {banners.length === 0
                      ? t("NO_BANNERS_FOUND")
                      : t("NO_BANNERS_MATCH")}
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
            htmlFor="promo-banner-rows-per-page"
            className="text-xs font-medium whitespace-nowrap max-sm:sr-only"
          >
            {t("ROWS_PER_PAGE")}
          </Label>
          <Select
            value={`${table.getState().pagination.pageSize}`}
            onValueChange={(value: string | null) => {
              if (value) table.setPageSize(Number(value))
            }}
          >
            <SelectTrigger
              size="sm"
              className="h-8 w-18 shrink-0 rounded-full border-0 bg-muted/60 text-xs shadow-none"
              id="promo-banner-rows-per-page"
            >
              <SelectValue placeholder={table.getState().pagination.pageSize} />
            </SelectTrigger>
            <SelectContent side="top" className="rounded-2xl text-xs">
              <SelectGroup>
                {[10, 20, 30, 40, 50].map((pageSize: number) => (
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
            disabled={!table.getCanPreviousPage() || isPending}
            title={t("FIRST_PAGE")}
          >
            <ChevronsLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("FIRST_PAGE")}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8 rounded-full border-0 bg-muted/50 shadow-none hover:bg-muted"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage() || isPending}
            title={t("PREVIOUS_PAGE")}
          >
            <ChevronLeftIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("PREVIOUS_PAGE")}</span>
          </Button>
          <Button
            variant="outline"
            size="icon"
            className="size-8 rounded-full border-0 bg-muted/50 shadow-none hover:bg-muted"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage() || isPending}
            title={t("NEXT_PAGE")}
          >
            <ChevronRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("NEXT_PAGE")}</span>
          </Button>
          <Button
            variant="ghost"
            className="hidden size-8 rounded-full bg-muted/50 p-0 hover:bg-muted sm:flex"
            onClick={() => table.setPageIndex(table.getPageCount() - 1)}
            disabled={!table.getCanNextPage() || isPending}
            title={t("LAST_PAGE")}
          >
            <ChevronsRightIcon className="size-4 rtl:rotate-180" />
            <span className="sr-only">{t("LAST_PAGE")}</span>
          </Button>
        </div>
      </div>

      <DeletePromoBannerDialog
        banner={deletingBanner}
        open={Boolean(deletingBanner)}
        onOpenChange={(open: boolean) => {
          if (!open) setDeletingBanner(null)
        }}
        onDeleted={handleDeleted}
      />
    </div>
  )
}