/**
 * @file lib/actions/products/queries/get-admin-products-list.ts
 * @description Retrieves a concise summary list of all products for the administrative dashboard table.
 * Calculates minimum stock quantities, price ranges, and the nearest expiration date per product.
 * Products without variants use their own price, stock, and expiration date.
 */

"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { ApiResult } from "../../types/utils"
import { AdminProductSummary } from "../types"
import type { Tables } from "@/lib/database/supabase/database.types"

type AdminProductVariantRow = Pick<
  Tables<"product_variants">,
  "price" | "stock_quantity" | "expiration_date"
>

export async function getAdminProductsList(): Promise<
  ApiResult<AdminProductSummary[]>
> {
  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from("products")
    .select(
      `
      id,
      name,
      slug,
      is_active,
      price,
      stock_quantity,
      expiration_date,
      category:categories!products_category_id_fkey (
        name,
        name_ar
      ),
      brand:brands!products_brand_id_fkey (
        name,
        name_ar
      ),
      product_variants (
        price,
        stock_quantity,
        expiration_date
      )
    `
    )
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[get-admin-products-list] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "FETCH_ADMIN_PRODUCTS_ERROR",
    }
  }

  const products: AdminProductSummary[] = (data ?? []).map((prod) => {
    // المنتج بلا متغيرات يعتمد على حقوله الخاصة
    const variants: AdminProductVariantRow[] =
      prod.product_variants.length > 0 ? prod.product_variants : [prod]

    // حساب العدد الأقل للمتغيرات (Minimum Stock Quantity)
    const stockQuantities = variants
      .map((v) => Number(v.stock_quantity))
      .filter((s: number) => !isNaN(s))

    const minStock =
      stockQuantities.length > 0 ? Math.min(...stockQuantities) : 0

    // حساب الأسعار
    const prices = variants
      .map((v) => Number(v.price))
      .filter((p: number) => !isNaN(p) && p > 0)

    // حساب التاريخ الأقرب لانتهاء الصلاحية (Nearest Expiration Date)
    const nearestExpirationDate =
      variants
        .map((variant: AdminProductVariantRow) => variant.expiration_date)
        .filter((date): date is string => Boolean(date))
        .sort()[0] ?? null

    return {
      id: prod.id,
      name: prod.name,
      slug: prod.slug,
      is_active: prod.is_active,
      category_name: prod.category?.name || prod.category?.name_ar || null,
      brand_name: prod.brand?.name || prod.brand?.name_ar || null,
      nearest_expiration_date: nearestExpirationDate,
      total_stock: minStock, // تم التعديل ليصبح العدد الأقل (Minimum Stock)
      min_price: prices.length > 0 ? Math.min(...prices) : 0,
      max_price: prices.length > 0 ? Math.max(...prices) : 0,
    }
  })

  return {
    success: true,
    data: products,
  }
}