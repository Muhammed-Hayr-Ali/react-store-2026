/**
 * @file lib/actions/users/mutations/delete-user.ts
 * @role Deletes a user account and its profile.
 * @inputs input: DeleteUserInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createAdminClient } from "@/lib/database/supabase/admin"

interface DeleteUserInput {
  userId: string
}

export async function deleteUser(
  input: DeleteUserInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const idValidation = z.string().uuid().safeParse(input.userId)
  if (!idValidation.success) {
    return { success: false, error: "INVALID_USER_ID" }
  }

  try {
    const supabase = await createAdminClient()

    const { error: authError } = await supabase.auth.admin.deleteUser(
      input.userId
    )
    if (authError) {
      console.error("[deleteUser] Auth deletion failed", {
        message: authError.message,
      })
      return { success: false, error: "DELETE_USER_AUTH_ERROR" }
    }

    // Explicitly delete the profile as a safeguard if cascade cleanup fails.
    const { error: profileError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", input.userId)

    if (profileError) {
      console.error("Error deleting user profile:", profileError.message)
    }

    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    return { success: true, data: null }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}
