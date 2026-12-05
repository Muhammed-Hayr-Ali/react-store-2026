/**
 * @file lib/actions/addresses/mutations/delete-address.ts
 * @role Deletes a delivery address owned by the authenticated user.
 * @inputs input: DeleteAddressInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { deleteAddressSchema, type DeleteAddressInput } from "../schema"

export async function deleteAddress(
  input: DeleteAddressInput
): Promise<ApiResult<null>> {
  const validation = deleteAddressSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const { data, error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", validation.data.address_id)
    .eq("user_id", user.id)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[deleteAddress] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  if (!data) {
    return { success: false, error: "DATABASE_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data: null }
}
