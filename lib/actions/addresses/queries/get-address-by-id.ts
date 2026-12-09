/**
 * @file lib/actions/addresses/queries/get-address-by-id.ts
 * @role Fetches a single delivery address by ID for the authenticated user.
 * @inputs addressId: string
 * @outputs Promise<ApiResult<AddressRow>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"

import type { AddressRow } from "../types"

export async function getAddressById(
  addressId: string
): Promise<ApiResult<AddressRow>> {
  if (!addressId?.trim()) {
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

  const { data, error } = await supabase
    .from("addresses")
    .select("*")
    .eq("id", addressId)
    .eq("user_id", user.id)
    .maybeSingle()

  if (error) {
    console.error("[getAddressById] Database query failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  if (!data) {
    return { success: false, error: "DATABASE_ERROR" }
  }

  return { success: true, data }
}