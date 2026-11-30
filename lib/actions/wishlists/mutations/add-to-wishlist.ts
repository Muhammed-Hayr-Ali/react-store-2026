/**
 * @file lib/actions/wishlists/mutations/add-to-wishlist.ts
 * @role Adds a product to the user's wishlist.
 * @inputs input: WishlistInput
 * @outputs Promise<ApiResult<Tables<"wishlists">>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import type { Tables } from "@/lib/database/supabase/database.types"
import { getValidationDetails } from "@/lib/actions/validation"

import { wishlistSchema, type WishlistInput } from "../schemas"
import { getCurrentUser } from "../../users/queries/get-current-user"

export async function addToWishlist(
  input: WishlistInput
): Promise<ApiResult<Tables<"wishlists">>> {
  const validation = wishlistSchema.safeParse(input)
  if (!validation.success) {
    console.error("Wishlist Validation Error:", validation.error)
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = await createServerClient()

  const result = await getCurrentUser()

  if (!result.success || !result.data) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const userId = result.data?.id

  const { data, error } = await supabase
    .from("wishlists")
    .insert({
      user_id: userId,
      product_id: validation.data.product_id,
    })
    .select("*")
    .single()

  if (error) {
    console.error(
      "Supabase Insert Wishlist Error Code:",
      error.code,
      "Message:",
      error.message,
      "Details:",
      error.details
    )

    if (error.code === "23505") {
      console.error("[add-to-wishlist] database query failed", {
        code: error.code,
        message: error.message,
      })

      return {
        success: false,
        error: "WISHLIST_ITEM_ALREADY_EXISTS",
      }
    }

    console.error("[add-to-wishlist] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "ADD_TO_WISHLIST_ERROR",
    }
  }

  revalidatePath("/", "layout")
  return { success: true, data }
}
