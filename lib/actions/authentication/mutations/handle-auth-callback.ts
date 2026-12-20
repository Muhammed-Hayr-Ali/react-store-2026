/**
 * @file lib/actions/authentication/mutations/handle-auth-callback.ts
 * @role Exchanges an OAuth authorization code for an active user session.
 * @inputs input: AuthCallbackInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { mergeGuestCartToUser } from "@/lib/actions/cart"

import { getValidationDetails } from "../../validation"
import type { AuthCallbackInput } from "../types"
import { authCallbackSchema } from "../schemas"
import { COOKIES_KEYS, LOGIN_METHODS } from "@/lib/config/app_config"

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