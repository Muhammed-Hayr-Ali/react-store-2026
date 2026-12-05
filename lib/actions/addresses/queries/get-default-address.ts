/**
 * @file lib/actions/addresses/queries/get-default-address.ts
 * @role Fetches the default delivery address for the authenticated user, falling back to the most recent address.
 * @inputs None
 * @outputs Promise<ApiResult<AddressRow | null>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"

import type { AddressRow } from "../types"

export async function getDefaultAddress(): Promise<ApiResult<AddressRow | null>> {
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
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[getDefaultAddress] Database query failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  return { success: true, data: data ?? null }
}