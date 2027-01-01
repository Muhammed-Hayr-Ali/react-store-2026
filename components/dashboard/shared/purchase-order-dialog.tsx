/**
 * @file components/dashboard/shared/purchase-order-dialog.tsx
 * @description Standalone dashboard toolbar dialog for building and printing dual-currency purchase orders.
 */
"use client"

import * as React from "react"
import {
  ClipboardListIcon,
  PlusIcon,
  PrinterIcon,
  Trash2Icon,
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { purchaseOrderPrintPayloadSchema } from "@/lib/actions/purchase-orders/schemas"
import type {
  PurchaseOrderCatalogItem,
  PurchaseOrderLine,
  PurchaseOrderTotals,
} from "@/lib/actions/purchase-orders/types"
import { printPurchaseOrder } from "./print-purchase-order"
import { getPurchaseOrderCatalog } from "@/lib/actions/purchase-orders"

function toStoredAmount(raw: string, currency: PricingCurrency): number {
  const num = Number(raw.trim())
  if (!Number.isFinite(num) || num <= 0) return 0
  return currency === "USD" ? Math.round(num * 100) : Math.round(num)
}

function formatStored(amount: number, currency: PricingCurrency): string {
  if (currency === "USD") {
    const dollars = amount / 100
    return `${dollars.toLocaleString("en-US", {
      minimumFractionDigits: dollars % 1 === 0 ? 0 : 2,
      maximumFractionDigits: 2,
    })} $`
  }
  return `${Math.round(amount).toLocaleString("en-US")} ل.س`
}

export function PurchaseOrderDialog({
  children,
}: {
  children?: React.ReactElement
}) {
  const [open, setOpen] = React.useState(false)
  const [catalog, setCatalog] = React.useState<PurchaseOrderCatalogItem[]>([])
  const [loaded, setLoaded] = React.useState(false)

  const [search, setSearch] = React.useState("")
  const [selectedProductId, setSelectedProductId] = React.useState<
    string | null
  >(null)
  const [name, setName] = React.useState("")
  const [packCostInput, setPackCostInput] = React.useState("")
  const [currency, setCurrency] = React.useState<PricingCurrency>("SYP")
  const [quantityInput, setQuantityInput] = React.useState("1")

  const [lines, setLines] = React.useState<PurchaseOrderLine[]>([])
  const [printing, setPrinting] = React.useState(false)

  const quantityRef = React.useRef<HTMLInputElement>(null)

  React.useEffect(() => {
    if (!open || loaded) return
    void getPurchaseOrderCatalog().then((items) => {
      setCatalog(items)
      setLoaded(true)
    })
  }, [open, loaded])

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

  const handleSelectItem = (item: PurchaseOrderCatalogItem) => {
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
    window.requestAnimationFrame(() => quantityRef.current?.focus())
  }

  const handleAddLine = () => {
    const trimmedName = name.trim()
    if (!trimmedName) return

    const qty = Math.max(1, Number.parseInt(quantityInput || "1", 10) || 1)
    const storedCost = toStoredAmount(packCostInput, currency)

    setLines((prev) => {
      const existingIndex = prev.findIndex((row) =>
        selectedProductId
          ? row.productId === selectedProductId && row.currency === currency
          : row.name.toLowerCase() === trimmedName.toLowerCase() &&
            row.currency === currency
      )

      if (existingIndex !== -1) {
        const next = [...prev]
        next[existingIndex] = {
          ...next[existingIndex],
          quantity: next[existingIndex].quantity + qty,
          packCost: storedCost || next[existingIndex].packCost,
        }
        return next
      }

      return [
        ...prev,
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          productId: selectedProductId,
          name: trimmedName,
          packCost: storedCost,
          currency,
          quantity: qty,
          isCustom: !selectedProductId,
        },
      ]
    })

    setSelectedProductId(null)
    setName("")
    setPackCostInput("")
    setQuantityInput("1")
  }

  const handleRemoveLine = (id: string) => {
    setLines((prev) => prev.filter((row) => row.id !== id))
  }

  const totals = React.useMemo<PurchaseOrderTotals>(() => {
    let totalSyp = 0
    let totalUsd = 0
    let totalQuantity = 0

    for (const row of lines) {
      const lineTotal = row.packCost * row.quantity
      totalQuantity += row.quantity
      if (row.currency === "USD") totalUsd += lineTotal
      else totalSyp += lineTotal
    }

    return {
      totalSyp,
      totalUsd,
      itemCount: lines.length,
      totalQuantity,
    }
  }, [lines])

  const handlePrint = async () => {
    if (lines.length === 0 || printing) return
    setPrinting(true)
    try {
      const payload = purchaseOrderPrintPayloadSchema.parse({
        items: lines.map((line) => ({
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
      toast.error("تعذرت طباعة الطلبية")
    } finally {
      setPrinting(false)
    }
  }

  const triggerNode = children ?? (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="إنشاء طلبية"
      className="size-8 cursor-pointer rounded-full text-muted-foreground transition-colors hover:bg-background hover:text-foreground"
    >
      <ClipboardListIcon className="size-4" />
      <span className="sr-only">إنشاء طلبية</span>
    </Button>
  )

  return (
    <TooltipProvider delayDuration={250} disableHoverableContent>
      <Dialog open={open} onOpenChange={setOpen}>
        {open ? (
          <DialogTrigger asChild>{triggerNode}</DialogTrigger>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <DialogTrigger asChild>{triggerNode}</DialogTrigger>
            </TooltipTrigger>
            <TooltipContent side="bottom" sideOffset={6}>
              إنشاء طلبية
            </TooltipContent>
          </Tooltip>
        )}

        <DialogContent className="flex max-h-[88dvh] max-w-2xl flex-col gap-3 overflow-hidden">
          <DialogHeader className="pe-8 text-start">
            <DialogTitle className="flex items-center gap-2 text-sm font-semibold">
              <ClipboardListIcon className="size-4 text-primary" />
              <span>إنشاء طلبية</span>
            </DialogTitle>
            <DialogDescription className="sr-only">
              إنشاء طلبية للطباعة الحرارية
            </DialogDescription>
          </DialogHeader>

          <div className="relative">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث عن منتج بالاسم أو الباركود أو SKU..."
              className="h-9 text-xs"
              autoComplete="off"
            />
            {filteredCatalog.length > 0 && (
              <div className="absolute inset-x-0 top-10 z-30 max-h-52 overflow-y-auto rounded-lg border border-border bg-popover p-1 shadow-md">
                {filteredCatalog.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-2 text-start text-xs hover:bg-muted"
                  >
                    <span className="truncate font-medium">{item.name}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {item.pack_cost !== null
                        ? formatStored(item.pack_cost, item.pricing_currency)
                        : "—"}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_110px_84px_84px_auto]">
            <Input
              value={name}
              onChange={(e) => {
                setSelectedProductId(null)
                setName(e.target.value)
              }}
              placeholder="اسم المنتج أو منتج جديد"
              className="h-9 text-xs"
              autoComplete="off"
            />
            <Input
              type="text"
              inputMode="decimal"
              value={packCostInput}
              onChange={(e) => setPackCostInput(e.target.value)}
              placeholder="سعر الطرد"
              className="h-9 text-xs tabular-nums"
              dir="ltr"
              autoComplete="off"
            />
            <Select
              value={currency}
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
            <Input
              ref={quantityRef}
              type="text"
              inputMode="numeric"
              value={quantityInput}
              onChange={(e) => setQuantityInput(e.target.value)}
              placeholder="العدد"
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
            <Button
              type="button"
              onClick={handleAddLine}
              disabled={!name.trim()}
              className="h-9 gap-1 text-xs"
            >
              <PlusIcon className="size-3.5" />
              إضافة
            </Button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border border-border">
            <table className="w-full border-collapse text-xs">
              <thead className="sticky top-0 bg-muted/80 text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-start font-semibold">الصنف</th>
                  <th className="px-3 py-2 text-center font-semibold">العدد</th>
                  <th className="px-3 py-2 text-end font-semibold">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {lines.length === 0 ? (
                  <tr>
                    <td
                      colSpan={3}
                      className="px-3 py-8 text-center text-muted-foreground"
                    >
                      لم تُضف أي أصناف بعد
                    </td>
                  </tr>
                ) : (
                  lines.map((row) => (
                    <tr key={row.id}>
                      <td className="px-3 py-2 font-medium">
                        <span>{row.name}</span>
                        {row.isCustom && (
                          <span className="ms-1.5 rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] text-amber-700 dark:text-amber-400">
                            جديد
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-center tabular-nums">
                        {row.quantity}
                      </td>
                      <td className="px-3 py-2 text-end tabular-nums">
                        <div className="inline-flex items-center justify-end gap-2">
                          <span>
                            {formatStored(
                              row.packCost * row.quantity,
                              row.currency
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveLine(row.id)}
                            aria-label="حذف السطر"
                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                          >
                            <Trash2Icon className="size-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-3">
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
              <span>إجمالي الليرة: {formatStored(totals.totalSyp, "SYP")}</span>
              <span>
                إجمالي الدولار: {formatStored(totals.totalUsd, "USD")}
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={lines.length === 0 || printing}
                onClick={() => setLines([])}
                className="text-xs"
              >
                تفريغ
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={lines.length === 0 || printing}
                onClick={() => void handlePrint()}
                className="gap-1.5 text-xs"
              >
                <PrinterIcon className="size-3.5" />
                طباعة الطلبية
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </TooltipProvider>
  )
}
