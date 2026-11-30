/**
 * @file lib/actions/role/mutations/delete-role.ts
 * @role Deletes a role that has no user assignments.
 * @inputs input: DeleteRoleInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
 import { roleIdSchema, type DeleteRoleInput } from "../schemas"

export async function deleteRole(
  input: DeleteRoleInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_ROLES)
  if (denied) return denied

  const validation = roleIdSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = await createServerClient()
  const { count, error: assignmentsError } = await supabase
    .from("user_roles")
    .select("role_id", { count: "exact", head: true })
    .eq("role_id", validation.data.roleId)

  if (assignmentsError) {
    console.error("[deleteRole] Assignment check failed", {
      code: assignmentsError.code,
      message: assignmentsError.message,
    })
    return { success: false, error: "CHECK_ROLE_ASSIGNMENTS_ERROR" }
  }

  if (count && count > 0) {
    return { success: false, error: "ROLE_IN_USE" }
  }

  // The delete also catches assignments created after the initial count check.
  const { data: deletedRole, error } = await supabase
    .from("roles")
    .delete()
    .eq("id", validation.data.roleId)
    .select("id")
    .maybeSingle()

  if (error) {
    console.error("[deleteRole] Database delete failed", {
      code: error.code,
      message: error.message,
    })
    return {
      success: false,
      error: error.code === "23503" ? "ROLE_IN_USE" : "DELETE_ROLE_ERROR",
    }
  }

  if (!deletedRole) {
    return { success: false, error: "ROLE_NOT_FOUND" }
  }

  revalidatePath("/", "layout")

  return { success: true, data: null }
}
