/**
 * @file lib/actions/users/mutations/update-user-status.ts
 * @role Updates a user's account status.
 * @inputs input: UpdateUserStatusFormValues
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
import {
  updateUserStatusSchema,
  type UpdateUserStatusFormValues,
} from "../schemas"

export async function updateUserStatus(
  input: UpdateUserStatusFormValues
): Promise<ApiResult<null>> {
  // تغيير حالة الحساب صلاحية إدارية صريحة.
  // سياسة RLS + trigger prevent_profile_privileged_updates يمنعان
  // أي محاولة من المستخدم نفسه لتغيير status / banned_at.
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = updateUserStatusSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { userId, status, banReason } = validation.data

  try {
    const supabase = await createServerClient()
    const isBanned = status === "banned"

    const updatePayload = {
      status,
      ban_reason: isBanned
        ? banReason?.trim() || "Administrative action"
        : null,
      banned_at: isBanned ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(updatePayload)
      .eq("id", userId)
      .select("id")
      .maybeSingle()

    if (error) {
      console.error("[updateUserStatus] Database update failed", {
        code: error.code,
        message: error.message,
      })
      return { success: false, error: "UPDATE_STATUS_ERROR" }
    }

    if (!data) {
      return { success: false, error: "INVALID_USER_ID" }
    }

    revalidatePath("/", "layout")
    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    return { success: true, data: null }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}
