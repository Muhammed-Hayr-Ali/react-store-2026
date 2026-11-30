/**
 * @file lib/actions/role/mutations/update-role.ts
 * @role Updates a role's permissions or description.
 * @inputs input: UpdateRolePermissionsInput
 * @outputs Promise<ApiResult<RoleRecord>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import {
  updateRolePermissionsSchema,
  type UpdateRolePermissionsInput,
} from "../schemas"
import { toRoleRecord, type RoleRecord } from "../types"

export async function updateRole(
  input: UpdateRolePermissionsInput
): Promise<ApiResult<RoleRecord>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_ROLES)
  if (denied) return denied

  const validation = updateRolePermissionsSchema.safeParse(input)
  if (!validation.success) {
    const validationDetails = getValidationDetails(validation.error)
    console.error("[updateRole] Validation Error:", validationDetails)
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: validationDetails,
    }
  }

  const { roleId, description, permissions } = validation.data
  const supabase = await createServerClient()

  const updatePayload: { permissions: string[]; description?: string | null } =
    {
      permissions,
    }
  if (description !== undefined) {
    updatePayload.description = description
  }

  const { data: updatedRole, error } = await supabase
    .from("roles")
    .update(updatePayload)
    .eq("id", roleId)
    .select()
    .single()

  if (error) {
    console.error("[updateRole] Database update failed", {
      code: error.code,
      message: error.message,
    })
    return { success: false, error: "UPDATE_ROLE_ERROR" }
  }

  const role = updatedRole ? toRoleRecord(updatedRole) : null
  if (!role) {
    return {
      success: false,
      error: "UPDATE_ROLE_ERROR",
      fieldErrors: {
        database: ["The updated role has invalid permissions or was not returned."],
      },
    }
  }

  revalidatePath("/", "layout")

  return { success: true, data: role }
}