/**
 * @file lib/actions/products/queries/get-admin-products-list.ts
 * @role Retrieves a concise summary list of all products for the administrative dashboard table. Calculates minimum stock quantities, price ranges, pack/unit metadata, and the nearest expiration date.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<AdminProductSummary[]>>
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "../../types/utils"
import type { AdminProductSummary, PricingCurrency } from "../types"
import { getProductActionError, type ProductActionError } from "../errors"

type AdminProductVariantRow = {
  price: number | string | null
  stock_quantity: number | string | null
  low_stock_threshold: number | string | null
  track_inventory: boolean | null
  expiration_date: string | null
  is_active: boolean | null
}

type AdminProductsListResult =
  | { success: true; data: AdminProductSummary[] }
  | { success: false; error: ProductActionError }

const BATCH_SIZE = 1000

function normalizePricingCurrency(value: unknown): PricingCurrency {
  return value === "USD" ? "USD" : "SYP"
}

export async function getAdminProductsList(): Promise<
  ApiResult<AdminProductSummary[]>
> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) {
    return {
      success: false,
      error: getProductActionError(denied.error),
    } as ApiResult<AdminProductSummary[]>
  }

  const supabase = await createServerClient()

  // Supabase يقصّ النتيجة عند حد أقصى للصفوف، لذلك نقرأ على دفعات
  const fetchBatch = (from: number) =>
    supabase
      .from("products")
      .select(
        `
        id,
        name,
        slug,
        is_active,
        pricing_currency,
        price,
        stock_quantity,
        low_stock_threshold,
        track_inventory,
        expiration_date,
        pack_cost,
        units_per_pack,
        default_image_url,
        created_at,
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
          low_stock_threshold,
          track_inventory,
          expiration_date,
          is_active
        )
      `
      )
      .order("created_at", { ascending: false })
      .order("id")
      .range(from, from + BATCH_SIZE - 1)

  type BatchRow = NonNullable<
    Awaited<ReturnType<typeof fetchBatch>>["data"]
  >[number]

  const data: BatchRow[] = []
  let error: Awaited<ReturnType<typeof fetchBatch>>["error"] = null

  while (true) {
    const batch = await fetchBatch(data.length)
    error = batch.error
    if (error) break
    if (!batch.data?.length) break
    data.push(...batch.data)
    if (batch.data.length < BATCH_SIZE) break
  }

  if (error) {
    console.error("[get-admin-products-list] database query failed", {
      code: error.code,
      message: error.message,
    })

    const failure: AdminProductsListResult = {
      success: false,
      error: getProductActionError("FETCH_ADMIN_PRODUCTS_ERROR"),
    }
    return failure as ApiResult<AdminProductSummary[]>
  }

  const products: AdminProductSummary[] = data.map((prod) => {
    const rawVariants: AdminProductVariantRow[] = Array.isArray(
      prod.product_variants
    )
      ? prod.product_variants
      : []

    // المنتج بلا متغيرات يعتمد على حقوله الخاصة
    // المتغيرات غير النشطة لا تُحسب إلا إذا كانت كلها غير نشطة
    const activeVariants = rawVariants.filter((v) => v.is_active)
    const variants: AdminProductVariantRow[] = activeVariants.length
      ? activeVariants
      : rawVariants.length
        ? rawVariants
        : [prod]

    // نفس قاعدة بطاقة الملخص: حد كل عنصر، للعناصر النشطة المتتبَّعة فقط
    const isLowStock = (
      rawVariants.length > 0 ? activeVariants : [prod]
    ).some(
      (item) =>
        Boolean(item.track_inventory) &&
        Number(item.stock_quantity ?? 0) <= Number(item.low_stock_threshold ?? 0)
    )

    // حساب العدد الأقل للمتغيرات (Minimum Stock Quantity)
    const stockQuantities = variants
      .map((v) => Number(v.stock_quantity))
      .filter((s: number) => Number.isFinite(s))

    const minStock =
      stockQuantities.length > 0 ? Math.min(...stockQuantities) : 0

    // حساب الأسعار
    const prices = variants
      .map((v) => Number(v.price))
      .filter((p: number) => Number.isFinite(p) && p > 0)

    // حساب التاريخ الأقرب لانتهاء الصلاحية (Nearest Expiration Date)
    const nearestExpirationDate =
      variants
        .map((variant: AdminProductVariantRow) => variant.expiration_date)
        .filter((date): date is string => Boolean(date))
        .sort()[0] ?? null

    const rawPackCost = prod.pack_cost
    const parsedPackCost =
      rawPackCost !== null &&
      rawPackCost !== undefined &&
      Number.isFinite(Number(rawPackCost))
        ? Number(rawPackCost)
        : null

    const rawUnitsPerPack = prod.units_per_pack
    const parsedUnitsPerPack =
      rawUnitsPerPack !== null &&
      rawUnitsPerPack !== undefined &&
      Number.isFinite(Number(rawUnitsPerPack)) &&
      Number(rawUnitsPerPack) > 0
        ? Math.trunc(Number(rawUnitsPerPack))
        : 1

    const prodRow = prod as typeof prod & { pricing_currency?: unknown }

    return {
      id: prod.id,
      name: prod.name,
      slug: prod.slug,
      is_active: Boolean(prod.is_active),
      pricing_currency: normalizePricingCurrency(prodRow.pricing_currency),
      category_name: prod.category?.name || prod.category?.name_ar || null,
      brand_name: prod.brand?.name || prod.brand?.name_ar || null,
      nearest_expiration_date: nearestExpirationDate,
      total_stock: minStock,
      is_low_stock: isLowStock,
      min_price: prices.length > 0 ? Math.min(...prices) : 0,
      max_price: prices.length > 0 ? Math.max(...prices) : 0,
      pack_cost: parsedPackCost,
      units_per_pack: parsedUnitsPerPack,
      default_image_url: prod.default_image_url,
      created_at: prod.created_at,
    }
  })

  return {
    success: true,
    data: products,
  }
}