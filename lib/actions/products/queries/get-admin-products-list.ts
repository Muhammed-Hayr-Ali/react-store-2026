/**
 * @file lib/actions/products/queries/get-admin-products-list.ts
 * @role Retrieves a concise summary list of all products for the administrative dashboard table. Calculates minimum stock quantities, price ranges, and the nearest e...
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<AdminProductSummary[]> >
 */
"use server"

import { createServerClient } from "@/lib/database/supabase/server"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { ApiResult } from "../../types/utils"
import { AdminProductSummary } from "../types"
import type { Tables } from "@/lib/database/supabase/database.types"

type AdminProductVariantRow = Pick<
  Tables<"product_variants">,
  "price" | "stock_quantity" | "expiration_date"
>

const BATCH_SIZE = 1000

export async function getAdminProductsList(): Promise<
  ApiResult<AdminProductSummary[]>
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
        id,
        name,
        slug,
        is_active,
        price,
        stock_quantity,
        low_stock_threshold,
        track_inventory,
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

  const data: NonNullable<Awaited<ReturnType<typeof fetchBatch>>["data"]> = []
  let error: Awaited<ReturnType<typeof fetchBatch>>["error"] = null

  while (true) {
    const batch = await fetchBatch(data.length)
    error = batch.error
    if (error || !batch.data?.length) break
    data.push(...batch.data)
  }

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

  const products: AdminProductSummary[] = data.map((prod) => {
    // المنتج بلا متغيرات يعتمد على حقوله الخاصة
    // المتغيرات غير النشطة لا تُحسب إلا إذا كانت كلها غير نشطة
    const activeVariants = prod.product_variants.filter((v) => v.is_active)
    const variants: AdminProductVariantRow[] = activeVariants.length
      ? activeVariants
      : prod.product_variants.length
        ? prod.product_variants
        : [prod]

    // نفس قاعدة بطاقة الملخص: حد كل عنصر، للعناصر النشطة المتتبَّعة فقط
    const isLowStock = (
      prod.product_variants.length > 0 ? activeVariants : [prod]
    ).some(
      (item) =>
        item.track_inventory && item.stock_quantity <= item.low_stock_threshold
    )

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
      is_low_stock: isLowStock,
      min_price: prices.length > 0 ? Math.min(...prices) : 0,
      max_price: prices.length > 0 ? Math.max(...prices) : 0,
    }
  })

  return {
    success: true,
    data: products,
  }
}