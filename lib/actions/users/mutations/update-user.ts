/**
 * @file lib/actions/users/mutations/update-user.ts
 * @role Updates a user's profile information.
 * @inputs input: UpdateUserFormValues
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { Database } from "@/lib/database/supabase/database.types"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { updateUserSchema, type UpdateUserFormValues } from "../schemas"

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"]

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<null> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function updateUser(
  input: UpdateUserFormValues
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = updateUserSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const validatedInput = validation.data

  try {
    const supabase = await createServerClient()

    const payload: ProfileUpdate = {
      first_name: validatedInput.firstName?.trim() || null,
      last_name: validatedInput.lastName?.trim() || null,
      phone: validatedInput.phoneNumber?.trim() || null,
      updated_at: new Date().toISOString(),
    }

    if (validatedInput.gender !== undefined) {
      payload.gender = validatedInput.gender?.trim() || null
    }

    if (validatedInput.avatar !== undefined) {
      payload.avatar = validatedInput.avatar?.trim() || null
    }

    if (validatedInput.emailVerified !== undefined) {
      payload.email_verified = validatedInput.emailVerified
    }

    if (validatedInput.phoneVerified !== undefined) {
      payload.phone_verified = validatedInput.phoneVerified
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(payload)
      .eq("id", validatedInput.userId)
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[updateUser] Database update failed", {
        code: error.code,
        message: error.message,
      })
      return fail("UPDATE_USER_ERROR")
    }

    if (!data) {
      return fail("INVALID_USER_ID")
    }

    revalidatePath("/", "layout")
    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    return { success: true, data: null }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}