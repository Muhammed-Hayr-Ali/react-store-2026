/**
 * @file lib/actions/staff-access/mutations/assign-user-role.ts
 * @role Assigns a role to a user.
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

export async function assignRoleToUser(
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

  const { data: existingAssignment } = await supabase
    .from("user_roles")
    .select("id")
    .eq("user_id", userId)
    .eq("role_id", roleId)
    .maybeSingle()

  if (existingAssignment) {
    return {
      success: false,
      error: "ROLE_ALREADY_ASSIGNED",
    }
  }

  const { error } = await supabase.from("user_roles").insert({
    user_id: userId,
    role_id: roleId,
  })

  if (error) {
    console.error("[assignRoleToUser] Database insert failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "ASSIGN_ROLE_ERROR" }
  }

  revalidatePath("/", "layout")

  return {
    success: true,
    data: null,
  }
}
