/**
 * @file lib/actions/purchase-orders/queries/get-catalog.ts
 * @description Read-only server query returning a minimal product catalog for standalone purchase orders.
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import type { PricingCurrency } from "@/lib/actions/products/types"
import type { PurchaseOrderCatalogItem } from "../types"

function normalizeCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

export async function getPurchaseOrderCatalog(): Promise<
  PurchaseOrderCatalogItem[]
> {
  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase
      .from("products")
      .select("id, name, pack_cost, pricing_currency, barcode, sku")
      .order("name", { ascending: true })
      .limit(1000)

    if (error || !data) {
      console.error("[getPurchaseOrderCatalog] Failed to fetch catalog:", error)
      return []
    }

    return data.map((row) => ({
      id: row.id,
      name: row.name,
      pack_cost: row.pack_cost === null ? null : Number(row.pack_cost),
      pricing_currency: normalizeCurrency(row.pricing_currency),
      barcode: row.barcode ?? null,
      sku: row.sku ?? null,
    }))
  } catch (error) {
    console.error("[getPurchaseOrderCatalog] Unexpected error:", error)
    return []
  }
}