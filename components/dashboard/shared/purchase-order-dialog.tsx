/**
 * @file components/dashboard/shared/purchase-order-dialog.tsx
 * @description Standalone dashboard toolbar dialog for building dual-currency purchase orders with consistent table column alignment when prices are hidden, quantity next to product name in the input bar, auto-scroll to latest added item, @dnd-kit drag-and-drop reordering, persistent localStorage draft and footer notes, keyboard-navigable catalog search, instant Enter-to-add on product name, cookie-backed supplier history, dividers, price hiding, and thermal printing.
 */
"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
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
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import {
  ClipboardListIcon,
  EyeOffIcon,
  GripVerticalIcon,
  MinusIcon,
  PlusIcon,
  PrinterIcon,
  Trash2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { getPurchaseOrderCatalog } from "@/lib/actions/purchase-orders/queries"
import { purchaseOrderPrintPayloadSchema } from "@/lib/actions/purchase-orders/schemas"
import type {
  PurchaseOrderCatalogItem,
  PurchaseOrderLine,
  PurchaseOrderTotals,
} from "@/lib/actions/purchase-orders/types"
import { cn } from "@/lib/utils"
import { printPurchaseOrder } from "./print-purchase-order"

const SUPPLIERS_COOKIE_KEY = "po_recent_suppliers_v1"
const SUPPLIERS_COOKIE_EVENT = "po:suppliers-cookie-change"
const MAX_SAVED_SUPPLIERS = 8
const SUPPLIERS_COOKIE_MAX_AGE = 315_360_000 // 10 years
const EMPTY_SUPPLIERS: string[] = []

const DRAFT_STORAGE_KEY = "po_draft_v1"
const DRAFT_STORAGE_EVENT = "po:draft-change"

interface PurchaseOrderDraft {
  lines: PurchaseOrderLine[]
  includePrices: boolean
  notes: string
}

const EMPTY_DRAFT: PurchaseOrderDraft = {
  lines: [],
  includePrices: true,
  notes: "",
}

let cachedSuppliersRaw: string | null = null
let cachedSuppliersList: string[] = EMPTY_SUPPLIERS

let cachedDraftRaw: string | null = null
let cachedDraft: PurchaseOrderDraft = EMPTY_DRAFT

function subscribeSuppliersCookie(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  const onChange = () => callback()
  window.addEventListener("storage", onChange)
  window.addEventListener(SUPPLIERS_COOKIE_EVENT, onChange)
  return () => {
    window.removeEventListener("storage", onChange)
    window.removeEventListener(SUPPLIERS_COOKIE_EVENT, onChange)
  }
}

function readSuppliersCookieSnapshot(): string[] {
  if (typeof document === "undefined") return EMPTY_SUPPLIERS
  try {
    const match = document.cookie
      .split("; ")
      .find((part) => part.startsWith(`${SUPPLIERS_COOKIE_KEY}=`))
    const rawValue = match ? match.split("=").slice(1).join("=") : null
    if (rawValue === cachedSuppliersRaw) return cachedSuppliersList
    cachedSuppliersRaw = rawValue
    if (!rawValue) {
      cachedSuppliersList = EMPTY_SUPPLIERS
      return cachedSuppliersList
    }
    const parsed = JSON.parse(decodeURIComponent(rawValue))
    if (!Array.isArray(parsed)) {
      cachedSuppliersList = EMPTY_SUPPLIERS
      return cachedSuppliersList
    }
    const cleaned = parsed
      .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
      .slice(0, MAX_SAVED_SUPPLIERS)
    cachedSuppliersList = cleaned.length > 0 ? cleaned : EMPTY_SUPPLIERS
    return cachedSuppliersList
  } catch {
    cachedSuppliersList = EMPTY_SUPPLIERS
    return cachedSuppliersList
  }
}

function writeSuppliersCookie(names: string[]): void {
  if (typeof document === "undefined") return
  try {
    if (names.length === 0) {
      document.cookie = `${SUPPLIERS_COOKIE_KEY}=; path=/; max-age=0; SameSite=Lax`
    } else {
      const cleaned = Array.from(
        new Set(names.map((n) => n.trim()).filter(Boolean))
      ).slice(0, MAX_SAVED_SUPPLIERS)
      const encoded = encodeURIComponent(JSON.stringify(cleaned))
      document.cookie = `${SUPPLIERS_COOKIE_KEY}=${encoded}; path=/; max-age=${SUPPLIERS_COOKIE_MAX_AGE}; SameSite=Lax`
    }
    cachedSuppliersRaw = null
    window.dispatchEvent(new Event(SUPPLIERS_COOKIE_EVENT))
  } catch {
    // Ignore cookie access errors in restricted environments
  }
}

function sanitizeDraftLines(raw: unknown): PurchaseOrderLine[] {
  if (!Array.isArray(raw)) return []
  const result: PurchaseOrderLine[] = []
  for (const item of raw) {
    if (!item || typeof item !== "object") continue
    const row = item as Record<string, unknown>
    const kind = row.kind === "divider" ? "divider" : "item"
    const name = typeof row.name === "string" ? row.name.trim() : ""
    if (!name) continue

    const id =
      typeof row.id === "string" && row.id.trim()
        ? row.id
        : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    const productId =
      typeof row.productId === "string" && row.productId.trim()
        ? row.productId
        : null
    const currency: PricingCurrency = row.currency === "USD" ? "USD" : "SYP"
    const packCost =
      typeof row.packCost === "number" &&
      Number.isFinite(row.packCost) &&
      row.packCost >= 0
        ? row.packCost
        : 0
    const quantity =
      kind === "divider"
        ? 0
        : typeof row.quantity === "number" &&
            Number.isFinite(row.quantity) &&
            row.quantity >= 1
          ? Math.round(row.quantity)
          : 1
    const isCustom = Boolean(row.isCustom)

    result.push({
      id,
      kind,
      productId,
      name,
      packCost,
      currency,
      quantity,
      isCustom,
    })
  }
  return result
}

function subscribeDraftStorage(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === DRAFT_STORAGE_KEY) {
      callback()
    }
  }
  window.addEventListener("storage", handleStorage)
  window.addEventListener(DRAFT_STORAGE_EVENT, callback)
  return () => {
    window.removeEventListener("storage", handleStorage)
    window.removeEventListener(DRAFT_STORAGE_EVENT, callback)
  }
}

function readDraftSnapshot(): PurchaseOrderDraft {
  if (typeof window === "undefined") return EMPTY_DRAFT
  try {
    const raw = window.localStorage.getItem(DRAFT_STORAGE_KEY)
    if (raw === cachedDraftRaw) return cachedDraft
    cachedDraftRaw = raw
    if (!raw) {
      cachedDraft = EMPTY_DRAFT
      return cachedDraft
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const lines = sanitizeDraftLines(parsed?.lines)
    const includePrices =
      typeof parsed?.includePrices === "boolean" ? parsed.includePrices : true
    const notes = typeof parsed?.notes === "string" ? parsed.notes : ""
    cachedDraft = { lines, includePrices, notes }
    return cachedDraft
  } catch {
    cachedDraft = EMPTY_DRAFT
    return cachedDraft
  }
}

function writeDraftStorage(draft: PurchaseOrderDraft | null): void {
  if (typeof window === "undefined") return
  try {
    const hasNotes = Boolean(draft?.notes?.trim())
    const hasLines = Boolean(draft && draft.lines.length > 0)
    if (!draft || (!hasLines && !hasNotes)) {
      window.localStorage.removeItem(DRAFT_STORAGE_KEY)
    } else {
      window.localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft))
    }
    cachedDraftRaw = null
    window.dispatchEvent(new Event(DRAFT_STORAGE_EVENT))
  } catch {
    // Ignore localStorage quota/permission errors
  }
}

function toStoredAmount(raw: string, currency: PricingCurrency): number {
  const num = Number(raw.trim())
  if (!Number.isFinite(num) || num <= 0) return 0
  return currency === "USD" ? Math.round(num * 100) : Math.round(num)
}

function formatStored(
  amount: number,
  currency: PricingCurrency,
  sypSuffix: string
): string {
  if (currency === "USD") {
    const dollars = amount / 100
    return `${dollars.toLocaleString("en-US", {
      minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })} $`
  }
  return `${Math.round(amount).toLocaleString("en-US")} ${sypSuffix}`
}

interface SortableOrderRowProps {
  row: PurchaseOrderLine
  includePrices: boolean
  customBadgeLabel: string
  removeLabel: string
  sypSuffix: string
  onRemove: (id: string) => void
}

function SortableOrderRow({
  row,
  includePrices,
  customBadgeLabel,
  removeLabel,
  sypSuffix,
  onRemove,
}: SortableOrderRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: row.id })

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const dragHandle = (
    <button
      type="button"
      {...attributes}
      {...listeners}
      aria-label={row.name}
      className="cursor-grab touch-none rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground active:cursor-grabbing"
    >
      <GripVerticalIcon className="size-3.5" />
    </button>
  )

  if (row.kind === "divider") {
    return (
      <tr
        ref={setNodeRef}
        style={style}
        className={cn(
          "bg-muted/55",
          isDragging && "relative z-20 opacity-85 shadow-md"
        )}
      >
        <td
          colSpan={includePrices ? 3 : 2}
          className="px-3 py-2 font-semibold text-foreground"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2">
              {dragHandle}
              <span className="h-px flex-1 bg-border" />
              <span className="shrink-0 px-1">{row.name}</span>
              <span className="h-px flex-1 bg-border" />
            </div>
            <button
              type="button"
              onClick={() => onRemove(row.id)}
              aria-label={removeLabel}
              className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
            >
              <Trash2Icon className="size-3.5" />
            </button>
          </div>
        </td>
      </tr>
    )
  }

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={cn(
        "bg-background",
        isDragging && "relative z-20 opacity-85 shadow-md"
      )}
    >
      <td className="px-3 py-2 font-medium">
        <div className="flex items-center gap-1.5">
          {dragHandle}
          <span className="truncate">{row.name}</span>
          {row.isCustom && (
            <span className="ms-0.5 shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-400">
              {customBadgeLabel}
            </span>
          )}
        </div>
      </td>
      <td className="w-28 px-3 py-2 text-end tabular-nums">
        {includePrices ? (
          <span>{row.quantity}</span>
        ) : (
          <div className="flex items-center justify-end gap-2">
            <span>{row.quantity}</span>
            <button
              type="button"
              onClick={() => onRemove(row.id)}
              aria-label={removeLabel}
              className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
            >
              <Trash2Icon className="size-3.5" />
            </button>
          </div>
        )}
      </td>
      {includePrices && (
        <td className="w-36 px-3 py-2 text-end tabular-nums">
          <div className="flex items-center justify-end gap-2">
            <span className="truncate">
              {formatStored(row.packCost * row.quantity, row.currency, sypSuffix)}
            </span>
            <button
              type="button"
              onClick={() => onRemove(row.id)}
              aria-label={removeLabel}
              className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
            >
              <Trash2Icon className="size-3.5" />
            </button>
          </div>
        </td>
      )}
    </tr>
  )
}

export function PurchaseOrderDialog({
  children,
}: {
  children?: React.ReactElement
}) {
  const t = useTranslations("PurchaseOrder")

  const [open, setOpen] = React.useState(false)
  const [catalog, setCatalog] = React.useState<PurchaseOrderCatalogItem[]>([])
  const [loaded, setLoaded] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [activeResultIndex, setActiveResultIndex] = React.useState(-1)
  const [selectedProductId, setSelectedProductId] = React.useState<string | null>(
    null
  )
  const [name, setName] = React.useState("")
  const [packCostInput, setPackCostInput] = React.useState("")
  const [currency, setCurrency] = React.useState<PricingCurrency>("SYP")
  const [quantityInput, setQuantityInput] = React.useState("")

  const draft = React.useSyncExternalStore(
    subscribeDraftStorage,
    readDraftSnapshot,
    () => EMPTY_DRAFT
  )
  const lines = draft.lines
  const includePrices = draft.includePrices
  const notes = draft.notes

  const [dividerText, setDividerText] = React.useState("")
  const savedSuppliers = React.useSyncExternalStore(
    subscribeSuppliersCookie,
    readSuppliersCookieSnapshot,
    () => EMPTY_SUPPLIERS
  )
  const [printing, setPrinting] = React.useState(false)

  const nameRef = React.useRef<HTMLInputElement>(null)
  const quantityRef = React.useRef<HTMLInputElement>(null)
  const resultItemRefs = React.useRef<(HTMLButtonElement | null)[]>([])
  const tableContainerRef = React.useRef<HTMLDivElement>(null)
  const prevLinesLengthRef = React.useRef<number>(lines.length)

  const scrollToBottom = React.useCallback((smooth = false) => {
    const container = tableContainerRef.current
    if (!container) return
    window.requestAnimationFrame(() => {
      container.scrollTo({
        top: container.scrollHeight,
        behavior: smooth ? "smooth" : "auto",
      })
    })
  }, [])

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const updateDraft = React.useCallback(
    (updater: (prev: PurchaseOrderDraft) => PurchaseOrderDraft) => {
      const current = readDraftSnapshot()
      const next = updater(current)
      writeDraftStorage(next)
    },
    []
  )

  React.useEffect(() => {
    if (!open || loaded) return
    let cancelled = false
    void getPurchaseOrderCatalog().then((items) => {
      if (cancelled) return
      setCatalog(items)
      setLoaded(true)
    })
    return () => {
      cancelled = true
    }
  }, [open, loaded])

  React.useEffect(() => {
    if (!open) return
    scrollToBottom(false)
  }, [open, scrollToBottom])

  React.useEffect(() => {
    if (open && lines.length > prevLinesLengthRef.current) {
      scrollToBottom(true)
    }
    prevLinesLengthRef.current = lines.length
  }, [open, lines.length, scrollToBottom])

  const filteredCatalog = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return []
    return catalog
      .filter(
        (item) =>
          item.name.toLowerCase().includes(q) ||
          item.barcode?.toLowerCase().includes(q) ||
          item.sku?.toLowerCase().includes(q)
      )
      .slice(0, 8)
  }, [catalog, search])

  React.useEffect(() => {
    if (activeResultIndex < 0) return
    resultItemRefs.current[activeResultIndex]?.scrollIntoView({
      block: "nearest",
    })
  }, [activeResultIndex])

  const rememberSupplier = React.useCallback((supplierName: string) => {
    const trimmed = supplierName.trim()
    if (!trimmed) return
    const prev = readSuppliersCookieSnapshot()
    const next = [
      trimmed,
      ...prev.filter((item) => item.toLowerCase() !== trimmed.toLowerCase()),
    ].slice(0, MAX_SAVED_SUPPLIERS)
    writeSuppliersCookie(next)
  }, [])

  const removeSavedSupplier = React.useCallback((supplierName: string) => {
    const prev = readSuppliersCookieSnapshot()
    const next = prev.filter((item) => item !== supplierName)
    writeSuppliersCookie(next)
  }, [])

  const clearSavedSuppliers = React.useCallback(() => {
    writeSuppliersCookie([])
  }, [])

  const handleSelectItem = React.useCallback((item: PurchaseOrderCatalogItem) => {
    setSelectedProductId(item.id)
    setName(item.name)
    setCurrency(item.pricing_currency)
    if (item.pack_cost !== null && item.pack_cost > 0) {
      setPackCostInput(
        item.pricing_currency === "USD"
          ? String(item.pack_cost / 100)
          : String(Math.round(item.pack_cost))
      )
    } else {
      setPackCostInput("")
    }
    setSearch("")
    setActiveResultIndex(-1)
    window.requestAnimationFrame(() => quantityRef.current?.focus())
  }, [])

  const handleSearchKeyDown = React.useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (filteredCatalog.length === 0) return

      if (e.key === "ArrowDown") {
        e.preventDefault()
        setActiveResultIndex((prev) =>
          prev < filteredCatalog.length - 1 ? prev + 1 : 0
        )
      } else if (e.key === "ArrowUp") {
        e.preventDefault()
        setActiveResultIndex((prev) =>
          prev > 0 ? prev - 1 : filteredCatalog.length - 1
        )
      } else if (e.key === "Enter") {
        e.preventDefault()
        const target =
          filteredCatalog[activeResultIndex >= 0 ? activeResultIndex : 0]
        if (target) {
          handleSelectItem(target)
        }
      } else if (e.key === "Escape") {
        e.preventDefault()
        setSearch("")
        setActiveResultIndex(-1)
      }
    },
    [activeResultIndex, filteredCatalog, handleSelectItem]
  )

  const handleAddLine = () => {
    const trimmedName = name.trim()
    if (!trimmedName) return

    const qty = Math.max(1, Number.parseInt(quantityInput.trim() || "1", 10) || 1)
    const storedCost = toStoredAmount(packCostInput, currency)

    updateDraft((prev) => {
      const existingIndex = prev.lines.findIndex(
        (row) =>
          row.kind === "item" &&
          (selectedProductId
            ? row.productId === selectedProductId && row.currency === currency
            : row.name.toLowerCase() === trimmedName.toLowerCase() &&
              row.currency === currency)
      )

      if (existingIndex !== -1) {
        const nextLines = [...prev.lines]
        nextLines[existingIndex] = {
          ...nextLines[existingIndex],
          quantity: nextLines[existingIndex].quantity + qty,
          packCost: storedCost || nextLines[existingIndex].packCost,
        }
        return { ...prev, lines: nextLines }
      }

      return {
        ...prev,
        lines: [
          ...prev.lines,
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            kind: "item",
            productId: selectedProductId,
            name: trimmedName,
            packCost: storedCost,
            currency,
            quantity: qty,
            isCustom: !selectedProductId,
          },
        ],
      }
    })

    setSelectedProductId(null)
    setName("")
    setPackCostInput("")
    setQuantityInput("")
    window.requestAnimationFrame(() => nameRef.current?.focus())
  }

  const handleAddDivider = () => {
    const trimmed = dividerText.trim()
    const label = trimmed || t("DIVIDER_DEFAULT")

    if (trimmed) {
      rememberSupplier(trimmed)
    }

    updateDraft((prev) => ({
      ...prev,
      lines: [
        ...prev.lines,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kind: "divider",
          productId: null,
          name: label,
          packCost: 0,
          currency: "SYP",
          quantity: 0,
          isCustom: false,
        },
      ],
    }))
    setDividerText("")
  }

  const handleRemoveLine = React.useCallback(
    (id: string) => {
      updateDraft((prev) => ({
        ...prev,
        lines: prev.lines.filter((row) => row.id !== id),
      }))
    },
    [updateDraft]
  )

  const handleDragEnd = React.useCallback(
    (event: DragEndEvent) => {
      const { active, over } = event
      if (!over || active.id === over.id) return

      updateDraft((prev) => {
        const oldIndex = prev.lines.findIndex((row) => row.id === active.id)
        const newIndex = prev.lines.findIndex((row) => row.id === over.id)
        if (oldIndex === -1 || newIndex === -1) return prev
        return {
          ...prev,
          lines: arrayMove(prev.lines, oldIndex, newIndex),
        }
      })
    },
    [updateDraft]
  )

  const handleClearDraft = () => {
    writeDraftStorage(null)
  }

  const handleToggleIncludePrices = (hideChecked: boolean) => {
    updateDraft((prev) => ({
      ...prev,
      includePrices: !hideChecked,
    }))
  }

  const handleNotesChange = (value: string) => {
    updateDraft((prev) => ({
      ...prev,
      notes: value,
    }))
  }

  const totals = React.useMemo<PurchaseOrderTotals>(() => {
    let totalSyp = 0
    let totalUsd = 0
    let itemCount = 0
    let totalQuantity = 0

    for (const row of lines) {
      if (row.kind === "divider") continue
      const lineTotal = row.packCost * row.quantity
      itemCount += 1
      totalQuantity += row.quantity
      if (row.currency === "USD") totalUsd += lineTotal
      else totalSyp += lineTotal
    }

    return {
      totalSyp,
      totalUsd,
      itemCount,
      totalQuantity,
    }
  }, [lines])

  const handlePrint = async () => {
    if (totals.itemCount === 0 || printing) return
    setPrinting(true)
    try {
      const trimmedNotes = notes.trim()
      const payload = purchaseOrderPrintPayloadSchema.parse({
        title: t("PRINT_TITLE"),
        includePrices,
        notes: trimmedNotes || undefined,
        items: lines.map((line) => ({
          kind: line.kind,
          productId: line.productId,
          name: line.name,
          quantity: line.quantity,
          packCost: line.packCost,
          currency: line.currency,
          isCustom: line.isCustom,
        })),
        totalSyp: totals.totalSyp,
        totalUsd: totals.totalUsd,
      })
      await printPurchaseOrder(payload)
    } catch {
      toast.error(t("PRINT_ERROR"))
    } finally {
      setPrinting(false)
    }
  }

  const handleDialogOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) {
      setSearch("")
      setActiveResultIndex(-1)
    }
  }

  const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={t("TITLE")}
      className="size-8 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      <ClipboardListIcon className="size-4" />
      <span className="sr-only">{t("TITLE")}</span>
    </Button>
  )

  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        {open ? (
          <DialogTrigger asChild>{triggerNode}</DialogTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogTrigger asChild>{triggerNode}</DialogTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              {t("TITLE")}
            </TooltipContent>
          </Tooltip>
        )}

        <DialogContent className="top-1/2 flex h-[calc(100dvh-2rem)] max-h-[calc(100dvh-2rem)] w-[77vw] max-w-5xl -translate-y-1/2 flex-col gap-3 overflow-hidden p-5 sm:h-[calc(100dvh-2.5rem)] sm:max-h-[calc(100dvh-2.5rem)] sm:w-[77vw] sm:max-w-5xl sm:p-6">
          <DialogHeader className="pe-8 text-start">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <ClipboardListIcon className="size-4 text-primary" />
              <span>{t("TITLE")}</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              {t("DESCRIPTION")}
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setActiveResultIndex(-1)
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={t("SEARCH_PLACEHOLDER")}
              role="combobox"
              aria-expanded={filteredCatalog.length > 0}
              aria-controls="po-catalog-results"
              aria-activedescendant={
                activeResultIndex >= 0
                  ? `po-catalog-option-${activeResultIndex}`
                  : undefined
              }
              className="h-9 text-xs"
              autoComplete="off"
            />
            {filteredCatalog.length > 0 && (
              <div
                id="po-catalog-results"
                role="listbox"
                className="absolute inset-x-0 top-10 z-30 max-h-56 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md"
              >
                {filteredCatalog.map((item, idx) => {
                  const isActive = idx === activeResultIndex
                  return (
                    <button
                      key={item.id}
                      id={`po-catalog-option-${idx}`}
                      ref={(el) => {
                        resultItemRefs.current[idx] = el
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setActiveResultIndex(idx)}
                      onClick={() => handleSelectItem(item)}
                      className={cn(
                        "flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-3 py-2 text-start text-xs transition-colors",
                        isActive ? "bg-muted text-foreground" : "hover:bg-muted"
                      )}
                    >
                      <span className="truncate font-medium">{item.name}</span>
                      {includePrices && (
                        <span className="shrink-0 text-muted-foreground tabular-nums">
                          {item.pack_cost !== null
                            ? formatStored(
                                item.pack_cost,
                                item.pricing_currency,
                                t("SYP_SUFFIX")
                              )
                            : "—"}
                        </span>
                      )}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_88px_130px_92px_auto]">
            <Input
              ref={nameRef}
              value={name}
              onChange={(e) => {
                setSelectedProductId(null)
                setName(e.target.value)
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim()) {
                  e.preventDefault()
                  handleAddLine()
                }
              }}
              placeholder={t("NAME_PLACEHOLDER")}
              className="h-9 text-xs"
              autoComplete="off"
            />
            <Input
              ref={quantityRef}
              type="text"
              inputMode="numeric"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder={t("QTY_PLACEHOLDER")}
              className="h-9 text-xs tabular-nums"
              dir="ltr"
              autoComplete="off"
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault()
                  handleAddLine()
                }
              }}
            />
            <Input
              type="text"
              inputMode="decimal"
              value={packCostInput}
              onChange={(e) => setPackCostInput(e.target.value)}
              placeholder={t("PACK_COST_PLACEHOLDER")}
              disabled={!includePrices}
              className="h-9 text-xs tabular-nums"
              dir="ltr"
              autoComplete="off"
            />
            <Select
              value={currency}
              disabled={!includePrices}
              onValueChange={(v) => setCurrency(v === "USD" ? "USD" : "SYP")}
            >
              <SelectTrigger className="h-9 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="SYP">SYP</SelectItem>
                <SelectItem value="USD">USD</SelectItem>
              </SelectContent>
            </Select>
            <Button
              type="button"
              onClick={handleAddLine}
              disabled={!name.trim()}
              className="h-9 gap-1 px-4 text-xs"
            >
              <PlusIcon className="size-3.5" />
              {t("ADD")}
            </Button>
          </div>

          <div className="space-y-2 rounded-lg border border-border/60 bg-muted/30 px-3 py-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex min-w-60 flex-1 items-center gap-2">
                <Input
                  list="po-saved-suppliers"
                  value={dividerText}
                  onChange={(e) => setDividerText(e.target.value)}
                  placeholder={t("DIVIDER_PLACEHOLDER")}
                  className="h-8 text-xs"
                  autoComplete="off"
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault()
                      handleAddDivider()
                    }
                  }}
                />
                <datalist id="po-saved-suppliers">
                  {savedSuppliers.map((supplier) => (
                    <option key={supplier} value={supplier} />
                  ))}
                </datalist>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleAddDivider}
                  className="h-8 shrink-0 gap-1 text-xs"
                >
                  <MinusIcon className="size-3.5" />
                  {t("INSERT_DIVIDER")}
                </Button>
              </div>

              <div className="flex items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1.5 font-medium">
                  <EyeOffIcon className="size-3.5 text-muted-foreground" />
                  <span>{t("HIDE_PRICES_ON_INVOICE")}</span>
                </label>
                <Switch
                  checked={!includePrices}
                  onCheckedChange={handleToggleIncludePrices}
                  aria-label={t("HIDE_PRICES_ON_INVOICE")}
                />
              </div>
            </div>

            {savedSuppliers.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {savedSuppliers.map((supplier) => (
                  <div
                    key={supplier}
                    className="inline-flex items-center rounded-md border border-border/70 bg-background text-[11px]"
                  >
                    <button
                      type="button"
                      onClick={() => setDividerText(supplier)}
                      className="cursor-pointer px-2 py-0.5 font-medium hover:text-primary"
                    >
                      {supplier}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeSavedSupplier(supplier)}
                      aria-label={t("REMOVE_LINE")}
                      className="cursor-pointer pe-1.5 text-muted-foreground hover:text-destructive"
                    >
                      <XIcon className="size-3" />
                    </button>
                  </div>
                ))}

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={clearSavedSuppliers}
                  aria-label={t("CLEAR")}
                  title={t("CLEAR")}
                  className="size-6 cursor-pointer text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                >
                  <Trash2Icon className="size-3.5" />
                </Button>
              </div>
            )}
          </div>

          <div
            ref={tableContainerRef}
            className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border"
          >
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <table className="w-full table-fixed border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-muted/85 text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-start font-semibold">
                      {t("COL_ITEM")}
                    </th>
                    <th className="w-28 px-3 py-2 text-end font-semibold">
                      {t("COL_QTY")}
                    </th>
                    {includePrices && (
                      <th className="w-36 px-3 py-2 text-end font-semibold">
                        {t("COL_TOTAL")}
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {lines.length === 0 ? (
                    <tr>
                      <td
                        colSpan={includePrices ? 3 : 2}
                        className="px-3 py-10 text-center text-muted-foreground"
                      >
                        {t("EMPTY_LINES")}
                      </td>
                    </tr>
                  ) : (
                    <SortableContext
                      items={lines.map((row) => row.id)}
                      strategy={verticalListSortingStrategy}
                    >
                      {lines.map((row) => (
                        <SortableOrderRow
                          key={row.id}
                          row={row}
                          includePrices={includePrices}
                          customBadgeLabel={t("CUSTOM_BADGE")}
                          removeLabel={t("REMOVE_LINE")}
                          sypSuffix={t("SYP_SUFFIX")}
                          onRemove={handleRemoveLine}
                        />
                      ))}
                    </SortableContext>
                  )}
                </tbody>
              </table>
            </DndContext>
          </div>

          <Input
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder={t("NOTES_PLACEHOLDER")}
            maxLength={500}
            className="h-9 text-xs"
            autoComplete="off"
          />

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            {includePrices ? (
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
                <span>
                  {t("TOTAL_SYP")}:{" "}
                  {formatStored(totals.totalSyp, "SYP", t("SYP_SUFFIX"))}
                </span>
                <span>
                  {t("TOTAL_USD")}:{" "}
                  {formatStored(totals.totalUsd, "USD", t("SYP_SUFFIX"))}
                </span>
              </div>
            ) : (
              <div className="text-xs text-muted-foreground tabular-nums">
                {t("ITEMS_SUMMARY", {
                  items: totals.itemCount,
                  qty: totals.totalQuantity,
                })}
              </div>
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={(lines.length === 0 && !notes.trim()) || printing}
                onClick={handleClearDraft}
                className="h-9 text-xs"
              >
                {t("CLEAR")}
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={totals.itemCount === 0 || printing}
                onClick={() => void handlePrint()}
                className="h-9 gap-1.5 px-4 text-xs"
              >
                <PrinterIcon className="size-3.5" />
                {t("PRINT")}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  )
}