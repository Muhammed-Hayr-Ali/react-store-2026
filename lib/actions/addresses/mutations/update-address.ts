/**
 * @file lib/actions/addresses/mutations/update-address.ts
 * @role Updates an existing delivery address owned by the authenticated user.
 * @inputs input: AddressInput
 * @outputs Promise<ApiResult<AddressRow>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { addressSchema, type AddressInput } from "../schema"
import type { AddressRow } from "../types"

export async function updateAddress(
  input: AddressInput
): Promise<ApiResult<AddressRow>> {
  const validation = addressSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const values = validation.data
  if (!values.id) {
    return { success: false, error: "VALIDATION_ERROR" }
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

  if (values.is_default) {
    const { error: resetError } = await supabase
      .from("addresses")
      .update({ is_default: false, updated_at: nowIso })
      .eq("user_id", user.id)

    if (resetError) {
      console.error("[updateAddress] Failed to reset default addresses", {
        code: resetError.code,
        message: resetError.message,
      })
      return { success: false, error: "DATABASE_ERROR" }
    }
  }

  const { data, error } = await supabase
    .from("addresses")
    .update({
      label: values.label ?? null,
      recipient_name: values.recipient_name,
      phone: values.phone,
      city: values.city,
      area: values.area ?? null,
      street_address: values.street_address,
      building_details: values.building_details ?? null,
      latitude: values.latitude ?? null,
      longitude: values.longitude ?? null,
      is_default: Boolean(values.is_default),
      updated_at: nowIso,
    })
    .eq("id", values.id)
    .eq("user_id", user.id)
    .select("*")
    .maybeSingle()

  if (error) {
    console.error("[updateAddress] Database update failed", {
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
