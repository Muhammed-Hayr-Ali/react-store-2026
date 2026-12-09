/**
 * @file lib/actions/addresses/mutations/update-address.ts
 * @role Updates an existing delivery address belonging to the authenticated user.
 * @inputs addressId: string, input: AddressInput
 * @outputs Promise<ApiResult<AddressRow>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { addressSchema, type AddressInput } from "../schema"
import type { AddressRow } from "../types"

const DEFAULT_COUNTRY = "Syrian Arab Republic"

export async function updateAddress(
  addressId: string,
  input: AddressInput
): Promise<ApiResult<AddressRow>> {
  if (!addressId?.trim()) {
    return { success: false, error: "VALIDATION_ERROR" }
  }

  const validation = addressSchema.safeParse(input)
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

  const values = validation.data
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
      label: values.label?.trim() || null,
      recipient_name: values.recipient_name.trim(),
      phone: values.phone.trim(),
      country: values.country?.trim() || DEFAULT_COUNTRY,
      city: values.city.trim(),
      area: values.area?.trim() || null,
      street_address: values.street_address.trim(),
      building_details: values.building_details?.trim() || null,
      latitude: values.latitude ?? null,
      longitude: values.longitude ?? null,
      is_default: Boolean(values.is_default),
      updated_at: nowIso,
    })
    .eq("id", addressId)
    .eq("user_id", user.id)
    .select("*")
    .single()

  if (error || !data) {
    console.error("[updateAddress] Database update failed", {
      code: error?.code,
      message: error?.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data }
}