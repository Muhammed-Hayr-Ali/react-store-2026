/**
 * @file lib/actions/wishlists/queries/get-wishlist-products.ts
 * @role Retrieves the full product records saved in the current user's wishlist.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<WishlistItemWithProduct[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import type { WishlistItemWithProduct } from "@/lib/actions/wishlists/types"
import { getCurrentUser } from "../../users/queries/get-current-user"

/**
 * تجلب المنتجات المحفوظة في قائمة المفضلة للمستخدم الحالي.
 */
export async function getWishlistProducts(): Promise<
  ApiResult<WishlistItemWithProduct[]>
> {
  const authResult = await getCurrentUser()
  if (!authResult.success || !authResult.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from("wishlists")
    .select(
      `
      id,
      user_id,
      product_id,
      created_at,
      product:products (
        id,
        name,
        slug,
        price,
        compare_at_price,
        default_image_url,
        stock_quantity,
        pricingCurrency,
        track_inventory,
        is_active
      )
    `
    )
    .eq("user_id", authResult.data.id)
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[get-wishlist-products] database query failed", {
      code: error.code,
      message: error.message,
      details: error.details,
    })

    return {
      success: false,
      error: "GET_WISHLIST_IDS_ERROR",
    }
  }

  const formattedItems: WishlistItemWithProduct[] = (data ?? []).map((row) => {
    const rawProduct = Array.isArray(row.product) ? row.product[0] : row.product

    return {
      id: row.id,
      user_id: row.user_id,
      product_id: row.product_id,
      created_at: row.created_at,
      product: rawProduct ?? null,
    }
  })

  return {
    success: true,
    data: formattedItems,
  }
}
