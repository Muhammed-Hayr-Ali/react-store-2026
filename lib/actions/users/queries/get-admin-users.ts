/**
 * @file lib/actions/users/queries/get-admin-users.ts
 * @role Retrieves users for the admin dashboard through Supabase RPC.
 * @inputs input?: GetAdminUsersInput
 * @outputs Promise<ApiResult<AdminUserSummary[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { getAdminUsersSchema, type GetAdminUsersInput } from "../schemas"
import { isUserStatus, type AdminUserSummary } from "../types"

function fail(
  error: ActionErrorKey,
  fieldErrors?: Record<string, string[]>
): ApiResult<AdminUserSummary[]> {
  return fieldErrors ? { success: false, error, fieldErrors } : { success: false, error }
}

/**
 * تجلب قائمة المستخدمين الإدارية مع مرشحات البحث والحالة.
 */
export async function getAdminUsers(
  input?: GetAdminUsersInput
): Promise<ApiResult<AdminUserSummary[]>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const validation = getAdminUsersSchema.safeParse(input ?? {})
  if (!validation.success) {
    return fail("VALIDATION_ERROR", getValidationDetails(validation.error))
  }

  const { search, status } = validation.data

  try {
    const supabase = await createServerClient()

    const { data, error } = await supabase.rpc("get_admin_users_list", {
      p_search: search || undefined,
      p_status: status || undefined,
    })

    if (error) {
      console.error("get_admin_users_list RPC failed:", {
        code: error.code,
        message: error.message,
        pgDetails: error.details,
        hint: error.hint,
      })

      console.error("[get-admin-users] database query failed", {
        code: error.code,
        message: error.message,
      })

      return fail("GET_USERS_ERROR")
    }

    const users: AdminUserSummary[] = []
    for (const row of data ?? []) {
      if (!isUserStatus(row.status)) {
        console.error("get_admin_users_list returned an invalid status:", {
          status: row.status,
        })

        return fail("GET_USERS_ERROR", {
          database: [`Unexpected account status "${row.status}".`],
        })
      }

      users.push({
        id: row.id,
        email: row.email ?? null,
        first_name: row.first_name ?? null,
        last_name: row.last_name ?? null,
        phone: row.phone ?? null,
        avatar: row.avatar ?? null,
        status: row.status,
        ban_reason: row.ban_reason ?? null,
        banned_at: row.banned_at ?? null,
        created_at: row.created_at,
        roles: row.roles ?? [],
      })
    }

    return { success: true, data: users }
  } catch (error) {
    console.error("[getAdminUsers] Unexpected error", error)
    return fail("UNEXPECTED_ERROR")
  }
}