/**
 * @file lib/actions/users/mutations/update-user.ts
 * @role Updates a user's profile information.
 * @inputs input: UpdateUserFormValues
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { updateUserSchema, type UpdateUserFormValues } from "../schemas"

export async function updateUser(
  input: UpdateUserFormValues
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = updateUserSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const validatedInput = validation.data

  try {
    const supabase = await createServerClient()

    const { error } = await supabase
      .from("profiles")
      .update({
        first_name: validatedInput.firstName?.trim() || null,
        last_name: validatedInput.lastName?.trim() || null,
        phone: validatedInput.phoneNumber?.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", validatedInput.userId)

    if (error) {
      console.error("[updateUser] Database update failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "UPDATE_USER_ERROR" }
    }

    revalidatePath("/", "layout")
    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    return { success: true, data: null }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}
