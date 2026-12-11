/**
 * @file lib/actions/wishlists/mutations/remove-from-wishlist.ts
 * @role Removes a product from the user's wishlist.
 * @inputs input: WishlistInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getValidationDetails } from "@/lib/actions/validation"

import { wishlistSchema, type WishlistInput } from "../schemas"
import { getCurrentUser } from "../../users/queries/get-current-user"

export async function removeFromWishlist(
  input: WishlistInput
): Promise<ApiResult<null>> {
  const validation = wishlistSchema.safeParse(input)
  if (!validation.success) {
    console.error("[remove-from-wishlist] validation failed", validation.error)
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const authResult = await getCurrentUser()
  if (!authResult.success || !authResult.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from("wishlists")
    .delete()
    .eq("user_id", authResult.data.id)
    .eq("product_id", validation.data.product_id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[remove-from-wishlist] database query failed", {
      code: error.code,
      message: error.message,
      details: error.details,
    })

    return {
      success: false,
      error: "REMOVE_FROM_WISHLIST_ERROR",
    }
  }

  if (!data) {
    return { success: false, error: "WISHLIST_ITEM_NOT_FOUND" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: null }
}