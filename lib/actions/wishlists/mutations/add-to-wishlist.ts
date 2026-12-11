/**
 * @file lib/actions/wishlists/mutations/add-to-wishlist.ts
 * @role Adds a product to the user's wishlist.
 * @inputs input: WishlistInput
 * @outputs Promise<ApiResult<WishlistRow>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import type { WishlistRow } from "@/lib/actions/wishlists/types"
import { getValidationDetails } from "@/lib/actions/validation"

import { wishlistSchema, type WishlistInput } from "../schemas"
import { getCurrentUser } from "../../users/queries/get-current-user"

export async function addToWishlist(
  input: WishlistInput
): Promise<ApiResult<WishlistRow>> {
  const validation = wishlistSchema.safeParse(input)
  if (!validation.success) {
    console.error("[add-to-wishlist] validation failed", validation.error)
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
    .insert({
      user_id: authResult.data.id,
      product_id: validation.data.product_id,
    })
    .select("*")
    .single()

  if (error) {
    console.error("[add-to-wishlist] database query failed", {
      code: error.code,
      message: error.message,
      details: error.details,
    })

    if (error.code === "23505") {
      return {
        success: false,
        error: "WISHLIST_ITEM_ALREADY_EXISTS",
      }
    }

    return {
      success: false,
      error: "ADD_TO_WISHLIST_ERROR",
    }
  }

  revalidatePath("/", "layout")
  return { success: true, data }
}