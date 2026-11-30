/**
 * @file lib/actions/staff-access/mutations/remove-user-role.ts
 * @role Removes a role from a staff user.
 * @inputs input: AssignUserRoleInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
 import { assignUserRoleSchema, type AssignUserRoleInput } from "../schemas"

export async function removeRoleFromUser(
  input: AssignUserRoleInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_ROLES)
  if (denied) return denied

  const validation = assignUserRoleSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { userId, roleId } = validation.data
  const supabase = await createServerClient()
  const { error } = await supabase
    .from("user_roles")
    .delete()
    .eq("user_id", userId)
    .eq("role_id", roleId)

  if (error) {
    console.error("[removeRoleFromUser] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "REMOVE_ROLE_ERROR" }
  }

  revalidatePath("/", "layout")
  return { success: true, data: null }
}
