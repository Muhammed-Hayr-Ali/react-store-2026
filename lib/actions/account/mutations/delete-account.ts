/**
 * @file lib/actions/account/mutations/delete-account.ts
 * @role Deletes the authenticated user's account, avatar storage file, and profile data.
 * @inputs None.
 * @outputs Promise<ApiResult<undefined>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { createClient } from "@/lib/database/supabase/server"

import { AVATAR_BUCKET, extractAvatarStoragePath } from "../types"

export async function deleteAccount(): Promise<ApiResult<undefined>> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const adminSupabase = createAdminClient()

  const { data: profile } = await adminSupabase
    .from("profiles")
    .select("avatar")
    .eq("id", user.id)
    .maybeSingle()

  const avatarUrl =
    profile?.avatar ??
    (typeof user.user_metadata?.avatar_url === "string"
      ? user.user_metadata.avatar_url
      : null)

  const avatarStoragePath = extractAvatarStoragePath(avatarUrl)
  if (avatarStoragePath) {
    const { error: removeError } = await adminSupabase.storage
      .from(AVATAR_BUCKET)
      .remove([avatarStoragePath])

    if (removeError) {
      console.error("[deleteAccount] Failed to remove avatar file", {
        message: removeError.message,
      })
    }
  }

  const { error: profileDeleteError } = await adminSupabase
    .from("profiles")
    .delete()
    .eq("id", user.id)

  if (profileDeleteError) {
    console.error("[deleteAccount] Failed to delete profile row", {
      code: profileDeleteError.code,
      message: profileDeleteError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  const { error: authDeleteError } = await adminSupabase.auth.admin.deleteUser(
    user.id
  )

  if (authDeleteError) {
    console.error("[deleteAccount] Failed to delete auth user", {
      message: authDeleteError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  await supabase.auth.signOut()
  revalidatePath("/", "layout")

  return { success: true, data: undefined }
}