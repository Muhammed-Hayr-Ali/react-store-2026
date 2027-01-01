/**
 * @file lib/actions/purchase-orders/types.ts
 * @description Types for the standalone purchase order restock feature (catalog items, lines, dividers/suppliers, optional notes, totals, and print payload).
 */
import type { PricingCurrency } from "@/lib/actions/products/types"

export interface PurchaseOrderCatalogItem {
  id: string
  name: string
  pack_cost: number | null
  pricing_currency: PricingCurrency
  barcode: string | null
  sku: string | null
}

export type PurchaseOrderLineKind = "item" | "divider"

export interface PurchaseOrderLine {
  id: string
  kind: PurchaseOrderLineKind
  productId: string | null
  name: string
  packCost: number // Stored in cents for USD, integer units for SYP
  currency: PricingCurrency
  quantity: number
  isCustom: boolean
}

export interface PurchaseOrderTotals {
  totalSyp: number
  totalUsd: number
  itemCount: number
  totalQuantity: number
}

export interface PurchaseOrderPrintItem {
  kind?: PurchaseOrderLineKind
  productId?: string | null
  name: string
  quantity: number
  packCost: number
  currency: PricingCurrency
  isCustom?: boolean
}

export interface PurchaseOrderPrintPayload {
  title?: string
  createdAt?: Date
  includePrices?: boolean
  notes?: string
  items: PurchaseOrderPrintItem[]
  totalSyp: number
  totalUsd: number
}