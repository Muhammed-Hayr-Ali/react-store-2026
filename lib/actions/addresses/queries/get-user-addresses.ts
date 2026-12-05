/**
 * @file lib/actions/addresses/queries/get-user-addresses.ts
 * @role Fetches all delivery addresses for the authenticated user, ordered by default and recency.
 * @inputs None
 * @outputs Promise<ApiResult<AddressRow[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"

import type { AddressRow } from "../types"

export async function getUserAddresses(): Promise<ApiResult<AddressRow[]>> {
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
    .eq("user_id", user.id)
    .order("is_default", { ascending: false })
    .order("created_at", { ascending: false })

  if (error) {
    console.error("[getUserAddresses] Database query failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  return { success: true, data: data ?? [] }
}