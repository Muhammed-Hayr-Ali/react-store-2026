/**
 * @file lib/actions/role/mutations/create-role.ts
 * @role Creates a role with its assigned permissions.
 * @inputs input: CreateRoleInput
 * @outputs Promise<ApiResult<RoleRecord>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
 import { toRoleRecord, type RoleRecord } from "../types"
import { createRoleSchema, type CreateRoleInput } from "../schemas"

export async function createRole(
  input: CreateRoleInput
): Promise<ApiResult<RoleRecord>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_ROLES)
  if (denied) return denied

  const validation = createRoleSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { name, description, permissions } = validation.data
  const supabase = await createServerClient()

  // Supabase serializes this array as JSON for the jsonb permissions column.
  const { data: newRole, error } = await supabase
    .from("roles")
    .insert({
      name,
      description: description || null,
      permissions: permissions,
    })
    .select()
    .single()

  if (error) {
    console.error("[createRole] Database insert failed", {
      code: error.code,
      message: error.message,
    })

    if (
      error.code === "23505" &&
      error.message.toLowerCase().includes("roles_name_key")
    ) {
      return { success: false, error: "ROLE_ALREADY_EXISTS" }
    }

    return { success: false, error: "CREATE_ROLE_ERROR" }
  }

  const role = newRole ? toRoleRecord(newRole) : null
  if (!role) {
    return {
      success: false,
      error: "CREATE_ROLE_ERROR",
      fieldErrors: {
        database: ["The created role has invalid permissions or was not returned."],
      },
    }
  }

  revalidatePath("/", "layout")

  return { success: true, data: role }
}
