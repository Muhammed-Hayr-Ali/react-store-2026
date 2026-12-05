/**
 * @file lib/actions/addresses/mutations/set-default-address.ts
 * @role Sets a single delivery address as the default for the authenticated user.
 * @inputs input: SetDefaultAddressInput
 * @outputs Promise<ApiResult<AddressRow>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { setDefaultAddressSchema, type SetDefaultAddressInput } from "../schema"
import type { AddressRow } from "../types"

export async function setDefaultAddress(
  input: SetDefaultAddressInput
): Promise<ApiResult<AddressRow>> {
  const validation = setDefaultAddressSchema.safeParse(input)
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

  const nowIso = new Date().toISOString()

  const { error: resetError } = await supabase
    .from("addresses")
    .update({ is_default: false, updated_at: nowIso })
    .eq("user_id", user.id)

  if (resetError) {
    console.error("[setDefaultAddress] Failed to reset default addresses", {
      code: resetError.code,
      message: resetError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  const { data, error } = await supabase
    .from("addresses")
    .update({ is_default: true, updated_at: nowIso })
    .eq("id", validation.data.address_id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle()

  if (error) {
    console.error("[setDefaultAddress] Database update failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  if (!data) {
    return { success: false, error: "DATABASE_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data }
}