/**
 * @file lib/actions/account/mutations/upload-avatar.ts
 * @role Uploads a profile avatar directly into the avatar storage bucket root and updates the user's profile.
 * @inputs formData: FormData
 * @outputs Promise<ApiResult<UploadedAvatarResult>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { createClient } from "@/lib/database/supabase/server"

import {
  ALLOWED_AVATAR_MIME_TYPES,
  AVATAR_BUCKET,
  MAX_AVATAR_BYTES,
  extractAvatarStoragePath,
  getAvatarFileExtension,
  type UploadedAvatarResult,
} from "../types"

function getUserAvatarPrefix(userId: string): string {
  return `avatar_${userId}_`
}

function isOwnedAvatarPath(path: string, userId: string): boolean {
  const cleanPath = path.replace(/^\/+/, "")
  if (cleanPath.includes("/")) return false
  const prefix = getUserAvatarPrefix(userId)
  return cleanPath.startsWith(prefix) || cleanPath === `avatar_${userId}`
}

export async function uploadAvatar(
  formData: FormData
): Promise<ApiResult<UploadedAvatarResult>> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

  const file = formData.get("avatar")
  const currentAvatarUrl =
    typeof formData.get("currentAvatarUrl") === "string"
      ? (formData.get("currentAvatarUrl") as string)
      : null

  if (
    !(file instanceof File) ||
    file.size === 0 ||
    !ALLOWED_AVATAR_MIME_TYPES.has(file.type)
  ) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: { avatar: ["INVALID_IMAGE_TYPE"] },
    }
  }

  if (file.size > MAX_AVATAR_BYTES) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: { avatar: ["IMAGE_TOO_LARGE"] },
    }
  }

  const adminSupabase = createAdminClient()
  const pathsToRemove = new Set<string>()

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("avatar")
    .eq("id", user.id)
    .maybeSingle()

  const candidateUrls = [profileRow?.avatar, currentAvatarUrl]
  for (const url of candidateUrls) {
    const oldPath = extractAvatarStoragePath(url)
    if (oldPath && isOwnedAvatarPath(oldPath, user.id)) {
      pathsToRemove.add(oldPath)
    }
  }

  const { data: bucketFiles, error: listError } = await adminSupabase.storage
    .from(AVATAR_BUCKET)
    .list(undefined, {
      limit: 100,
      search: getUserAvatarPrefix(user.id),
    })

  if (listError) {
    console.error("[uploadAvatar] Failed to list user avatars in bucket", {
      message: listError.message,
    })
  } else if (bucketFiles && bucketFiles.length > 0) {
    for (const item of bucketFiles) {
      if (item.name && isOwnedAvatarPath(item.name, user.id)) {
        pathsToRemove.add(item.name)
      }
    }
  }

  const ext = getAvatarFileExtension(file)
  const nextPath = `${getUserAvatarPrefix(user.id)}${Date.now()}.${ext}`
  pathsToRemove.delete(nextPath)

  if (pathsToRemove.size > 0) {
    const targets = Array.from(pathsToRemove)
    const { error: removeError } = await adminSupabase.storage
      .from(AVATAR_BUCKET)
      .remove(targets)

    if (removeError) {
      console.error("[uploadAvatar] Failed to remove old avatars", {
        targets,
        message: removeError.message,
      })
    }
  }

  const { error: uploadError } = await adminSupabase.storage
    .from(AVATAR_BUCKET)
    .upload(nextPath, file, {
      contentType: file.type,
      upsert: false,
    })

  if (uploadError) {
    console.error("[uploadAvatar] Storage upload failed", {
      message: uploadError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  const {
    data: { publicUrl },
  } = adminSupabase.storage.from(AVATAR_BUCKET).getPublicUrl(nextPath)

  const nowIso = new Date().toISOString()

  const { error: updateError } = await supabase
    .from("profiles")
    .update({ avatar: publicUrl, updated_at: nowIso })
    .eq("id", user.id)

  if (updateError) {
    console.error("[uploadAvatar] Profile avatar update failed", {
      code: updateError.code,
      message: updateError.message,
    })
    return { success: false, error: "DATABASE_ERROR" }
  }

  revalidatePath("/", "layout")

  return { success: true, data: { avatarUrl: publicUrl } }
}