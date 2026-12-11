/**
 * @file lib/actions/wishlists/queries/get-wishlist-product-ids.ts
 * @role Retrieves an array of product IDs present in the user's wishlist.
 * @inputs None (no parameters).
 * @outputs Promise<ApiResult<string[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getCurrentUser } from "../../users/queries/get-current-user"

/**
 * تجلب مصفوفة بمعرفات المنتجات الموجودة في مفضلة المستخدم الحالي.
 */
export async function getWishlistProductIds(): Promise<ApiResult<string[]>> {
  const authResult = await getCurrentUser()
  if (!authResult.success || !authResult.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from("wishlists")
    .select("product_id")
    .eq("user_id", authResult.data.id)

  if (error) {
    console.error("[get-wishlist-product-ids] database query failed", {
      code: error.code,
      message: error.message,
      details: error.details,
    })

    return {
      success: false,
      error: "GET_WISHLIST_IDS_ERROR",
    }
  }

  const productIds = (data ?? []).map((item) => item.product_id)

  return {
    success: true,
    data: productIds,
  }
}