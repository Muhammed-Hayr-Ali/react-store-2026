/**
 * @file lib/actions/products/queries/get-admin-products-summary.ts
 * @role Retrieves aggregate product counts for the dashboard summary based on each item's low-stock threshold and expiration dates.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<AdminProductsSummary> >
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { addDays, format, startOfToday } from "date-fns"
import type { ApiResult } from "../../types/utils"
import type { AdminProductsSummary } from "../types"
import type { Tables } from "@/lib/database/supabase/database.types"

type SummaryProductVariantRow = Pick<
  Tables<"product_variants">,
  "stock_quantity" | "expiration_date" | "low_stock_threshold" | "track_inventory"
>

const BATCH_SIZE = 1000

export async function getAdminProductsSummary(): Promise<
  ApiResult<AdminProductsSummary>
> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) return denied

  const supabase = await createServerClient()

  // Supabase يقصّ النتيجة عند حد أقصى للصفوف، لذلك نقرأ على دفعات
  const fetchBatch = (from: number) =>
    supabase
      .from("products")
      .select(
        `
        is_active,
        stock_quantity,
        low_stock_threshold,
        track_inventory,
        expiration_date,
        product_variants (
          stock_quantity,
          low_stock_threshold,
          track_inventory,
          expiration_date,
          is_active
        )
      `
      )
      .order("id")
      .range(from, from + BATCH_SIZE - 1)

  const data: NonNullable<Awaited<ReturnType<typeof fetchBatch>>["data"]> = []
  let error: Awaited<ReturnType<typeof fetchBatch>>["error"] = null

  while (true) {
    const batch = await fetchBatch(data.length)
    error = batch.error
    if (error || !batch.data?.length) break
    data.push(...batch.data)
  }

  if (error) {
    console.error("[get-admin-products-summary] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "FETCH_ADMIN_PRODUCTS_ERROR",
    }
  }

  // المنتج بلا متغيرات يعتمد على مخزونه وتاريخ صلاحيته
  const products = data.map((product) => {
    const stockItems: SummaryProductVariantRow[] =
      product.product_variants.length > 0
        ? product.product_variants.filter((variant) => variant.is_active)
        : [product]
    return { is_active: product.is_active, stockItems }
  })
  const today = startOfToday()
  const expirationLimit = addDays(today, 30)
  const todayValue = format(today, "yyyy-MM-dd")
  const expirationLimitValue = format(expirationLimit, "yyyy-MM-dd")

  return {
    success: true,
    data: {
      active: products.filter((product) => product.is_active).length,
      lowStock: products.filter(({ stockItems }) =>
        stockItems.some(
          (item) =>
            item.track_inventory &&
            item.stock_quantity <= item.low_stock_threshold
        )
      ).length,
      expiringSoon: products.filter(({ stockItems }) =>
        stockItems.some(
          (item) =>
            Boolean(item.expiration_date) &&
            item.expiration_date! >= todayValue &&
            item.expiration_date! <= expirationLimitValue
        )
      ).length,
    },
  }
}