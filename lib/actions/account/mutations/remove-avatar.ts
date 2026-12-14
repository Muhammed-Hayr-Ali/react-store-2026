/**
 * @file lib/actions/account/mutations/remove-avatar.ts
 * @role Removes the authenticated user's avatar from the profile, auth metadata, and storage.
 * @inputs None.
 * @outputs Promise<ApiResult<undefined>>
 */
"use server"

import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { createClient } from "@/lib/database/supabase/server"

import { AVATAR_BUCKET } from "../types"

export async function removeAvatar(): Promise<ApiResult<undefined>> {
  const supabase = await createClient()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return { success: false, error: "AUTH_REQUIRED" }
  }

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
  const { data: userFiles, error: listError } = await adminSupabase.storage
    .from(AVATAR_BUCKET)
    .list(user.id)

  if (listError) {
    console.error("[removeAvatar] Failed to list user avatar folder", {
      message: listError.message,
    })
  } else if (userFiles.length > 0) {
    const { error: removeError } = await adminSupabase.storage
      .from(AVATAR_BUCKET)
      .remove(userFiles.map((item) => `${user.id}/${item.name}`))

    if (removeError) {
      console.error("[removeAvatar] Failed to remove avatar files", {
        message: removeError.message,
      })
    }
  }

  revalidatePath("/", "layout")

  return { success: true, data: undefined }
}
