/**
 * @file lib/actions/account/mutations/update-account.ts
 * @role Updates profile details for the authenticated user.
 * @inputs input: AccountInput
 * @outputs Promise<ApiResult<ProfileRow>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getValidationDetails } from "@/lib/actions/validation"
import { createClient } from "@/lib/database/supabase/server"

import { accountSchema, type AccountInput } from "../schema"
import type { ProfileRow, ProfileUpdate } from "../types"

export async function updateAccount(
  input: AccountInput
): Promise<ApiResult<ProfileRow>> {
  const validation = accountSchema.safeParse(input)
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

  const updatePayload: ProfileUpdate = {
    first_name: values.firstName.trim(),
    last_name: values.lastName.trim() || null,
    phone: values.phone.trim(),
    gender: values.gender ?? null,
    updated_at: nowIso,
  }

  const { data, error } = await supabase
    .from("profiles")
    .update(updatePayload)
    .eq("id", user.id)
    .select("*")
    .single()

  if (error || !data) {
    console.error("[updateAccount] Database update failed", {
      code: error?.code,
      message: error?.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data }
}