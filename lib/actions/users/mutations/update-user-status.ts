/**
 * @file lib/actions/users/mutations/update-user-status.ts
 * @role Updates a user's account status and syncs Auth bans/session revocation.
 * @inputs input: UpdateUserStatusFormValues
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
import { createAdminClient } from "@/lib/database/supabase/admin"

import { getValidationDetails } from "../../validation"
import {
  updateUserStatusSchema,
  type UpdateUserStatusFormValues,
} from "../schemas"

type ProfileUpdate = Database["public"]["Tables"]["profiles"]["Update"]

const PERMANENT_BAN_DURATION = "876000h"
const SUSPENSION_BAN_DURATION = "720h"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<null> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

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
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const { userId, status, banReason } = validation.data

  try {
    const supabase = await createServerClient()
    const isBanned = status === "banned"
    const isRestricted = status === "banned" || status === "suspended"
    const nowIso = new Date().toISOString()

    const updatePayload: ProfileUpdate = {
      status,
      ban_reason: isBanned
        ? banReason?.trim() || "Administrative action"
        : null,
      banned_at: isBanned ? nowIso : null,
      updated_at: nowIso,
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
      return fail("UPDATE_STATUS_ERROR")
    }

    if (!data) {
      return fail("INVALID_USER_ID")
    }

    // مزامنة الحظر/التعليق في طبقة المصادقة وإسقاط الجلسات النشطة
    const admin = createAdminClient()
    const authBanDuration =
      status === "banned"
        ? PERMANENT_BAN_DURATION
        : status === "suspended"
          ? SUSPENSION_BAN_DURATION
          : "none"

    const { error: authError } = await admin.auth.admin.updateUserById(
      userId,
      { ban_duration: authBanDuration }
    )

    if (authError) {
      console.error("[updateUserStatus] Auth ban update failed", {
        userId,
        status,
        error: authError.message,
      })
      return fail("UPDATE_STATUS_ERROR")
    }

    if (isRestricted) {
      const { error: signOutError } = await admin.auth.admin.signOut(
        userId,
        "global"
      )
      if (signOutError) {
        console.error("[updateUserStatus] Global signOut failed", {
          userId,
          status,
          error: signOutError.message,
        })
      }
    }

    revalidatePath("/", "layout")
    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    return { success: true, data: null }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}