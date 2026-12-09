/**
 * @file lib/actions/addresses/mutations/delete-address.ts
 * @role Deletes a delivery address belonging to the authenticated user.
 * @inputs addressId: string
 * @outputs Promise<ApiResult<DeletedAddressResult>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createClient } from "@/lib/database/supabase/server"

import type { DeletedAddressResult } from "../types"

export async function deleteAddress(
  addressId: string
): Promise<ApiResult<DeletedAddressResult>> {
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

  const { data: deletedRow, error } = await supabase
    .from("addresses")
    .delete()
    .eq("id", addressId)
    .eq("user_id", user.id)
    .select("id, is_default")
    .maybeSingle()

  if (error) {
    console.error("[deleteAddress] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  if (!deletedRow) {
    return { success: false, error: "DATABASE_ERROR" }
  }

  if (deletedRow.is_default) {
    const { data: nextAddress } = await supabase
      .from("addresses")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    if (nextAddress?.id) {
      await supabase
        .from("addresses")
        .update({ is_default: true, updated_at: new Date().toISOString() })
        .eq("id", nextAddress.id)
        .eq("user_id", user.id)
    }
  }

  revalidatePath("/", "layout")

  return { success: true, data: { id: deletedRow.id } }
}