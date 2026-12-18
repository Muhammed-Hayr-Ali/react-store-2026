/**
 * @file lib/actions/users/mutations/delete-user.ts
 * @role Deletes a user account, its stored profile avatar (if hosted in storage), and its profile.
 * @inputs input: DeleteUserInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import type { ActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createAdminClient } from "@/lib/database/supabase/admin"

export interface DeleteUserInput {
  userId: string
}

function fail(error: ActionErrorKey): ApiResult<null> {
  return { success: false, error }
}

function extractStorageObject(
  avatarUrl: string | null | undefined
): { bucket: string; path: string } | null {
  if (!avatarUrl) return null

  const trimmed = avatarUrl.trim()
  if (!trimmed) return null

  const marker = "/storage/v1/object/public/"
  const idx = trimmed.indexOf(marker)
  if (idx === -1) return null

  const rest = trimmed
    .slice(idx + marker.length)
    .split(/[?#]/)[0]
    .replace(/^\/+/, "")

  const slashIdx = rest.indexOf("/")
  if (slashIdx <= 0) return null

  const bucket = rest.slice(0, slashIdx)
  let filePath = rest.slice(slashIdx + 1)

  try {
    filePath = decodeURIComponent(filePath)
  } catch {
    // Keep raw path if decoding fails
  }

  if (!bucket || !filePath) return null
  return { bucket, path: filePath }
}

export async function deleteUser(
  input: DeleteUserInput
): Promise<ApiResult<null>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_USERS)
  if (denied) return denied

  const idValidation = z.string().uuid().safeParse(input?.userId)
  if (!idValidation.success) {
    return fail("INVALID_UUID_ERROR")
  }

  const userId = idValidation.data

  try {
    const supabase = createAdminClient()

    const { data: profileRecord, error: fetchProfileError } = await supabase
      .from("profiles")
      .select("avatar")
      .eq("id", userId)
      .maybeSingle()

    if (fetchProfileError) {
      console.error("Error reading user profile before delete:", {
        userId,
        message: fetchProfileError.message,
      })
    }

    const storageObject = extractStorageObject(profileRecord?.avatar)
    if (storageObject) {
      const { error: removeAvatarError } = await supabase.storage
        .from(storageObject.bucket)
        .remove([storageObject.path])

      if (removeAvatarError) {
        console.error("Error deleting user avatar file:", {
          userId,
          bucket: storageObject.bucket,
          path: storageObject.path,
          message: removeAvatarError.message,
        })
      }
    }

    const { error: authError } = await supabase.auth.admin.deleteUser(userId)
    if (authError) {
      console.error("[deleteUser] Auth deletion failed", {
        userId,
        message: authError.message,
      })
      return fail("DELETE_USER_AUTH_ERROR")
    }

    // Explicitly delete the profile as a safeguard if cascade cleanup fails.
    const { error: profileError } = await supabase
      .from("profiles")
      .delete()
      .eq("id", userId)

    if (profileError) {
      console.error("Error deleting user profile:", profileError.message)
    }

    revalidatePath(APP_ROUTES.DASHBOARD.USERS)
    revalidatePath("/", "layout")
    return { success: true, data: null }
  } catch {
    return fail("UNEXPECTED_ERROR")
  }
}