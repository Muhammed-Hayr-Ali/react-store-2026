"use server"

/**
 * قراءة وتعديل سريع للمنتج من نقطة البيع.
 * لا نستخدم updateProduct لأنه يتطلب كل الحقول ويحذف الخيارات غير المرسلة.
 * هنا تُحدَّث حقول النموذج فقط.
 */
import { revalidatePath, revalidateTag } from "next/cache"
import { z } from "zod"

import { getProductActionError } from "@/lib/actions/products/errors"
import { productIdSchema } from "@/lib/actions/products/schemas"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { CACHE_TAG } from "@/lib/config/app_config"
import { createServerClient } from "@/lib/database/supabase/server"

/** القيم كما هي مخزنة: الدولار بالسنت والليرة كما هي. */
export interface EditableProduct {
  name: string
  barcode: string | null
  sku: string | null
  pricing_currency: PricingCurrency
  price: number
  compare_at_price: number | null
  pack_cost: number | null
  units_per_pack: number
  hasVariants: boolean
}

const money = z.number().int().nonnegative()

const patchSchema = z.object({
  name: z.string().trim().min(1),
  pricing_currency: z.enum(["SYP", "USD"]).optional(),
  price: money.optional(),
  compare_at_price: money.nullable().optional(),
  pack_cost: money.nullable().optional(),
  units_per_pack: z.number().int().min(1).optional(),
})

export type ProductPatch = z.infer<typeof patchSchema>

export async function getProductForEdit(
  id: string
): Promise<{ success: true; data: EditableProduct } | { success: false }> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied || !productIdSchema.safeParse({ id }).success) {
    return { success: false }
  }

  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("products")
    .select("*, product_variants(id)")
    .eq("id", id)
    .maybeSingle()

  if (error || !data) {
    if (error) console.error("[getProductForEdit] failed", error)
    return { success: false }
  }

  const row = data as typeof data & { pricing_currency?: unknown }

  return {
    success: true,
    data: {
      name: data.name,
      barcode: data.barcode,
      sku: data.sku,
      pricing_currency: row.pricing_currency === "USD" ? "USD" : "SYP",
      price: data.price,
      compare_at_price: data.compare_at_price,
      pack_cost: data.pack_cost,
      units_per_pack: data.units_per_pack ?? 1,
      hasVariants: data.product_variants.length > 0,
    },
  }
}

export async function updateProductQuick(
  id: string,
  patch: ProductPatch
): Promise<{ success: true } | { success: false }> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) {
    console.warn("[updateProductQuick]", getProductActionError(denied.error))
    return { success: false }
  }

  const parsed = patchSchema.safeParse(patch)
  if (!parsed.success || !productIdSchema.safeParse({ id }).success) {
    return { success: false }
  }

  const supabase = await createServerClient()
  const { data, error } = await supabase
    .from("products")
    .update({ ...parsed.data, updated_at: new Date().toISOString() })
    .eq("id", id)
    .select("id")
    .maybeSingle()

  if (error || !data) {
    if (error) console.error("[updateProductQuick] failed", error)
      console.log(error)
    return { success: false }
  }

  revalidateTag(CACHE_TAG.PRODUCTS, { expire: 0 })
  revalidatePath("/", "layout")
  return { success: true }
}
