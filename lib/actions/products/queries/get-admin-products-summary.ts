/**
 * @file lib/actions/products/queries/get-admin-products-summary.ts
 * @role Retrieves aggregate product counts for the dashboard summary based on minimum variant stock and expiration dates.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<AdminProductsSummary> >
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { addDays, format, startOfToday } from "date-fns"
import type { ApiResult } from "../../types/utils"
import type { AdminProductsSummary } from "../types"
import type { Tables } from "@/lib/database/supabase/database.types"

type SummaryProductVariantRow = Pick<
  Tables<"product_variants">,
  "stock_quantity" | "expiration_date"
>

export async function getAdminProductsSummary(): Promise<
  ApiResult<AdminProductsSummary>
> {
  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("products")
    .select(
      `
      is_active,
      stock_quantity,
      expiration_date,
      product_variants (stock_quantity, expiration_date)
    `
    )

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
  const products = (data ?? []).map((product) => {
    const stockItems: SummaryProductVariantRow[] =
      product.product_variants.length > 0
        ? product.product_variants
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
      lowStock: products.filter(({ stockItems }) => {
        // استخراج جميع الكميات وحساب الحد الأدنى (أقل كمية متوفرة)
        const stockQuantities = stockItems
          .map((item) => Number(item.stock_quantity))
          .filter((s) => !isNaN(s))

        const minStock =
          stockQuantities.length > 0 ? Math.min(...stockQuantities) : 0

        return minStock <= 10
      }).length,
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