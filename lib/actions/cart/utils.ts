/**
 * @file lib/actions/cart/utils.ts
 * @role Server-side helpers shared by the cart query and mutations.
 * @inputs Guest item ids, product and variant ids.
 * @outputs Guest item id helpers, resolveValidVariant
 */
import type { createClient } from "@/lib/database/supabase/server"

const GUEST_ITEM_PREFIX = "guest:"

export function buildGuestItemId(
  productId: string,
  variantId: string | null
): string {
  return `${GUEST_ITEM_PREFIX}${productId}:${variantId ?? ""}`
}

export function parseGuestItemId(
  itemId: string
): { productId: string; variantId: string | null } | null {
  if (!itemId.startsWith(GUEST_ITEM_PREFIX)) return null
  const raw = itemId.slice(GUEST_ITEM_PREFIX.length)
  const sepIndex = raw.indexOf(":")
  if (sepIndex <= 0) return null

  const productId = raw.slice(0, sepIndex).trim()
  const variantId = raw.slice(sepIndex + 1).trim() || null
  if (!productId) return null

  return { productId, variantId }
}

export async function resolveValidVariant(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  variantId?: string | null
): Promise<{
  variantId: string | null
  stockQuantity: number
  trackInventory: boolean
} | null> {
  const { data: product } = await supabase
    .from("products")
    .select("id, is_active, stock_quantity, track_inventory")
    .eq("id", productId)
    .eq("is_active", true)
    .maybeSingle()

  if (!product) return null

  if (variantId) {
    const { data: specificVariant } = await supabase
      .from("product_variants")
      .select("id, stock_quantity, track_inventory, is_active")
      .eq("id", variantId)
      .eq("product_id", productId)
      .eq("is_active", true)
      .maybeSingle()

    if (!specificVariant) return null
    return {
      variantId: specificVariant.id,
      stockQuantity: specificVariant.stock_quantity,
      trackInventory: specificVariant.track_inventory,
    }
  }

  // بدون variantId: نجلب كل المتغيرات لمعرفة إن كان المنتج بسيطاً
  const { data: productVariants, error: variantsError } = await supabase
    .from("product_variants")
    .select("id, stock_quantity, track_inventory, is_active")
    .eq("product_id", productId)
    .order("sort_order", { ascending: true })

  if (variantsError || !productVariants) return null

  // منتج بلا متغيرات: نعتمد على مخزون المنتج نفسه
  if (productVariants.length === 0) {
    return {
      variantId: null,
      stockQuantity: product.stock_quantity,
      trackInventory: product.track_inventory,
    }
  }

  // منتج له متغيرات: أول متغير مفعّل (وإن لم يوجد فهو غير متاح)
  const fallbackVariant = productVariants.find((variant) => variant.is_active)

  if (!fallbackVariant) return null
  return {
    variantId: fallbackVariant.id,
    stockQuantity: fallbackVariant.stock_quantity,
    trackInventory: fallbackVariant.track_inventory,
  }
}
