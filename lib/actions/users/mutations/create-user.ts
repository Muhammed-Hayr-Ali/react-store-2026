/**
 * @file lib/actions/users/mutations/create-user.ts
 * @role Creates a user account and its profile using the Supabase Admin API.
 * @inputs input: CreateUserFormValues
 * @outputs Promise<ApiResult<AdminUserSummary>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createAdminClient } from "@/lib/database/supabase/admin"

import { getValidationDetails } from "../../validation"
import { createUserSchema, type CreateUserFormValues } from "../schemas"
import type { AdminUserSummary } from "../types"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<AdminUserSummary> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

export async function createUser(
  input: CreateUserFormValues
): Promise<ApiResult<AdminUserSummary>> {
  // إنشاء الحسابات يستخدم مفتاح service_role، لذا الحارس هنا إلزامي
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = createUserSchema.safeParse(input)
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const safeData = validation.data

  try {
    const supabase = createAdminClient()

    const firstName = safeData.firstName?.trim() || null
    const lastName = safeData.lastName?.trim() || null
    const phone = safeData.phoneNumber?.trim() || null
    const gender = safeData.gender?.trim() || null
    const avatar = safeData.avatar?.trim() || null

    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: safeData.email,
        password: safeData.password || Math.random().toString(36).slice(-8),
        email_confirm: true,
        user_metadata: {
          first_name: firstName,
          last_name: lastName,
          phone,
          gender,
        },
      })

    if (authError || !authData.user) {
      const errorMsg = authError?.message?.toLowerCase() || ""
      if (
        errorMsg.includes("already registered") ||
        errorMsg.includes("already exists") ||
        errorMsg.includes("email_exists")
      ) {
        return fail("EMAIL_ALREADY_EXISTS")
      }
      console.error("[createUser] Auth user creation failed", {
        message: authError?.message,
      })
      return fail("CREATE_USER_ERROR")
    }

    const userId = authData.user.id
    const nowIso = new Date().toISOString()

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        email: safeData.email,
        first_name: firstName,
        last_name: lastName,
        phone,
        gender,
        avatar,
        status: "active",
        email_verified: true,
        created_at: nowIso,
        updated_at: nowIso,
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error saving user profile:", profileError.message)
    }

    const newUserSummary: AdminUserSummary = {
      id: userId,
      email: profileData?.email ?? authData.user.email ?? safeData.email,
      first_name: profileData?.first_name ?? firstName,
      last_name: profileData?.last_name ?? lastName,
      phone: profileData?.phone ?? phone,
      avatar: profileData?.avatar ?? avatar,
      gender: profileData?.gender ?? gender,
      status: "active",
      ban_reason: null,
      banned_at: null,
      email_verified: profileData?.email_verified ?? true,
      phone_verified: profileData?.phone_verified ?? null,
      created_at: profileData?.created_at ?? authData.user.created_at ?? nowIso,
      updated_at: profileData?.updated_at ?? nowIso,
      roles: [],
    }

    revalidatePath("/", "layout")
    return { success: true, data: newUserSummary }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}