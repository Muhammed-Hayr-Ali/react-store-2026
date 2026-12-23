/**
 * @file lib/actions/authentication/mutations/handle-auth-callback.ts
 * @role Exchanges an OAuth authorization code for an active user session
 *       and notifies admins when a new user registers via Google.
 * @inputs input: AuthCallbackInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import type { ApiResult } from "@/lib/actions/types/utils"
import { notifyAdmins } from "@/lib/actions/notifications/server/notify-admins"
import { createServerClient } from "@/lib/database/supabase/server"
import { mergeGuestCartToUser } from "@/lib/actions/cart"

import { getValidationDetails } from "../../validation"
import type { AuthCallbackInput } from "../types"
import { authCallbackSchema } from "../schemas"
import { COOKIES_KEYS, LOGIN_METHODS } from "@/lib/config/app_config"

const NEW_USER_WINDOW_MS = 2 * 60 * 1000 // دقيقتان
const SAME_TIMESTAMP_TOLERANCE_MS = 10 * 1000 // 10 ثوانٍ

function isNewlyCreatedGoogleUser(user: {
  created_at?: string
  last_sign_in_at?: string
}): boolean {
  const createdAt = user.created_at ? new Date(user.created_at).getTime() : 0
  if (!createdAt || Number.isNaN(createdAt)) return false

  const now = Date.now()
  if (now - createdAt <= NEW_USER_WINDOW_MS) {
    return true
  }

  const lastSignInAt = user.last_sign_in_at
    ? new Date(user.last_sign_in_at).getTime()
    : 0
  if (
    lastSignInAt &&
    !Number.isNaN(lastSignInAt) &&
    Math.abs(lastSignInAt - createdAt) <= SAME_TIMESTAMP_TOLERANCE_MS
  ) {
    return true
  }

  return false
}

/**
 * تستبدل رمز OAuth بجلسة مستخدم نشطة.
 */
export async function handleAuthCallback(
  input: AuthCallbackInput
): Promise<ApiResult<null>> {
  const validation = authCallbackSchema.safeParse(input)

  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const supabase = await createServerClient()

  const { data, error } = await supabase.auth.exchangeCodeForSession(
    validation.data.code
  )

  let activeUser = data.user ?? null
  let fromFreshExchange = Boolean(activeUser)

  if (error || !activeUser) {
    // في حال تم استهلاك الرمز مسبقاً (مثل React Strict Mode) وكان المستخدم مسجلاً للدخول بالفعل
    const {
      data: { user: existingUser },
    } = await supabase.auth.getUser()

    if (!existingUser) {
      if (error) {
        console.error("[handleAuthCallback] OAuth code exchange failed", {
          code: error.code,
          message: error.message,
        })
        return { success: false, error: "EXCHANGE_OAUTH_CODE_ERROR" }
      }

      return { success: false, error: "HANDLE_OAUTH_CALLBACK_ERROR" }
    }

    activeUser = existingUser
    fromFreshExchange = false
  }

  // إشعار الإدارة فقط عند التبادل الأول للرمز وعندما يكون الحساب جديداً
  if (fromFreshExchange && isNewlyCreatedGoogleUser(activeUser)) {
    try {
      const fullName =
        (typeof activeUser.user_metadata?.full_name === "string" &&
          activeUser.user_metadata.full_name.trim()) ||
        (typeof activeUser.user_metadata?.name === "string" &&
          activeUser.user_metadata.name.trim()) ||
        activeUser.email ||
        "مستخدم جديد"

      const notifyResult = await notifyAdmins({
        type: "new_user",
        titleKey: "NEW_USER_TITLE",
        bodyKey: "NEW_USER_BODY_GOOGLE",
        metadata: {
          user_id: activeUser.id,
          name: fullName,
          email: activeUser.email ?? "",
          provider: "google",
        },
        link: "/dashboard/users",
      })

      if (!notifyResult.success) {
        console.error("[handleAuthCallback] Admin notification failed", {
          userId: activeUser.id,
          error: notifyResult.error,
          fieldErrors: notifyResult.fieldErrors,
        })
      }
    } catch (notifyError) {
      console.error(
        "[handleAuthCallback] Admin notification threw unexpectedly",
        { userId: activeUser.id, notifyError }
      )
    }
  }

  try {
    await mergeGuestCartToUser()
  } catch (mergeError) {
    console.error("Failed to merge guest cart on OAuth callback:", mergeError)
  }

  const cookieStore = await cookies()
  cookieStore.set(COOKIES_KEYS.LOGIN_METHOD, LOGIN_METHODS.GOOGLE)

  revalidatePath("/", "layout")
  return { success: true, data: null }
}