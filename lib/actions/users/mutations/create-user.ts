/**
 * @file lib/actions/users/mutations/create-user.ts
 * @role Creates a user account and its profile using the Supabase Admin API.
 * @inputs input: CreateUserFormValues
 * @outputs Promise<ApiResult<AdminUserSummary>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createAdminClient } from "@/lib/database/supabase/admin"

import { getValidationDetails } from "../../validation"
import { createUserSchema, type CreateUserFormValues } from "../schemas"
import type { AdminUserSummary } from "../types"

export async function createUser(
  input: CreateUserFormValues
): Promise<ApiResult<AdminUserSummary>> {
  // إنشاء الحسابات يستخدم مفتاح service_role، لذا الحارس هنا إلزامي
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = createUserSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const safeData = validation.data

  try {
    const supabase = createAdminClient()

    const { data: authData, error: authError } =
      await supabase.auth.admin.createUser({
        email: safeData.email,
        password: safeData.password || Math.random().toString(36).slice(-8),
        email_confirm: true,
        user_metadata: {
          first_name: safeData.firstName,
          last_name: safeData.lastName,
        },
      })

    if (authError || !authData.user) {
      const errorMsg = authError?.message?.toLowerCase() || ""
      if (
        errorMsg.includes("already registered") ||
        errorMsg.includes("already exists") ||
        errorMsg.includes("email_exists")
      ) {
        return { success: false, error: "EMAIL_ALREADY_EXISTS" }
      }
      console.error("[createUser] Auth user creation failed", {
        message: authError?.message,
      })
      return { success: false, error: "CREATE_USER_ERROR" }
    }

    const userId = authData.user.id

    const { data: profileData, error: profileError } = await supabase
      .from("profiles")
      .upsert({
        id: userId,
        email: safeData.email,
        first_name: safeData.firstName || null,
        last_name: safeData.lastName || null,
        phone: safeData.phoneNumber || null,
        status: "active",
        created_at: new Date().toISOString(),
      })
      .select()
      .single()

    if (profileError) {
      console.error("Error saving user profile:", profileError.message)
    }

    const newUserSummary: AdminUserSummary = {
      id: userId,
      email: authData.user.email || safeData.email,
      first_name: safeData.firstName || null,
      last_name: safeData.lastName || null,
      phone: safeData.phoneNumber || null,
      avatar: profileData?.avatar ?? null,
      status: "active",
      ban_reason: null,
      banned_at: null,
      created_at: authData.user.created_at || new Date().toISOString(),
      roles: [],
    }

    revalidatePath("/", "layout")
    return { success: true, data: newUserSummary }
  } catch {
    return {
      success: false,
      error: "UNEXPECTED_ERROR",
    }
  }
}
