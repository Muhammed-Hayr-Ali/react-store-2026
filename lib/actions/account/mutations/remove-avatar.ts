/**
 * @file lib/actions/account/mutations/remove-avatar.ts
 * @role Removes the authenticated user's avatar from the profile, auth metadata, and avatar bucket root.
 * @inputs None.
 * @outputs Promise<ApiResult<undefined>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { createClient } from "@/lib/database/supabase/server"

import { AVATAR_BUCKET, extractAvatarStoragePath } from "../types"

function getUserAvatarPrefix(userId: string): string {
  return `avatar_${userId}_`
}

function isOwnedAvatarPath(path: string, userId: string): boolean {
  const cleanPath = path.replace(/^\/+/, "")
  if (cleanPath.includes("/")) return false
  const prefix = getUserAvatarPrefix(userId)
  return cleanPath.startsWith(prefix) || cleanPath === `avatar_${userId}`
}

export async function removeAvatar(): Promise<ApiResult<undefined>> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("avatar")
    .eq("id", user.id)
    .maybeSingle()

  // نحدّث الملف الشخصي أولاً حتى لا يبقى رابط لصورة محذوفة إن فشلت خطوة لاحقة
  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar: null, updated_at: new Date().toISOString() })
    .eq("id", user.id)

  if (updateError) {
    console.error("[removeAvatar] Profile avatar update failed", {
      code: updateError.code,
      message: updateError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  // صورة مزوّد تسجيل الدخول (مثل Google) محفوظة في بيانات المصادقة
  if (user.user_metadata?.avatar_url || user.user_metadata?.picture) {
    const { error: metadataError } = await supabase.auth.updateUser({
      data: { avatar_url: null, picture: null },
    })

    if (metadataError) {
      console.error("[removeAvatar] Failed to clear auth metadata", {
        message: metadataError.message,
      })
    }
  }

  const adminSupabase = createAdminClient()
  const pathsToRemove = new Set<string>()

  const currentPath = extractAvatarStoragePath(profileRow?.avatar)
  if (currentPath && isOwnedAvatarPath(currentPath, user.id)) {
    pathsToRemove.add(currentPath)
  }

  const { data: bucketFiles, error: listError } = await adminSupabase.storage
    .from(AVATAR_BUCKET)
    .list(undefined, {
      limit: 100,
      search: getUserAvatarPrefix(user.id),
    })

  if (listError) {
    console.error("[removeAvatar] Failed to list user avatars in bucket", {
      message: listError.message,
    })
  } else if (bucketFiles && bucketFiles.length > 0) {
    for (const item of bucketFiles) {
      if (item.name && isOwnedAvatarPath(item.name, user.id)) {
        pathsToRemove.add(item.name)
      }
    }
  }

  if (pathsToRemove.size > 0) {
    const { error: removeError } = await adminSupabase.storage
      .from(AVATAR_BUCKET)
      .remove(Array.from(pathsToRemove))

    if (removeError) {
      console.error("[removeAvatar] Failed to remove avatar files", {
        message: removeError.message,
      })
    }
  }

  revalidatePath("/", "layout")

  return { success: true, data: undefined }
}