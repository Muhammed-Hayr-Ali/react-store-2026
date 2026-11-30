/**
 * @file lib/actions/role/queries/get-role-by-id.ts
 * @description Retrieves a role by ID.
 */

"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { getValidationDetails } from "../../validation"
import { roleIdSchema, type RoleIdInput } from "../schemas"
import { toRoleRecord, type RoleRecord } from "../types"
 
/**
 * تجلب دورًا واحدًا باستخدام معرّفه.
 */
export async function getRoleById(
  input: RoleIdInput
): Promise<ApiResult<RoleRecord>> {
 

  const validation = roleIdSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      details: getValidationDetails(validation.error),
    }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase
    .from("roles")
    .select("id, name, description, permissions, created_at")
    .eq("id", validation.data.roleId)
    .single()

  if (error) {
    if (error.code === "PGRST116") {
      return {
        success: false,
        error: "ROLE_NOT_FOUND",
      }
    }
    console.error("[get-role-by-id] database query failed", {
      code: error.code,
      message: error.message,
    })

    return {
      success: false,
      error: "GET_ROLE_ERROR",
    }
  }

  const role = toRoleRecord(data)
  if (!role) {
    return {
      success: false,
      error: "GET_ROLE_ERROR",
      details: { database: [`Role "${data.name}" has invalid permissions.`] },
    }
  }

  return { success: true, data: role }
}
