/**
 * @file lib/actions/authentication/mutations/handle-auth-callback.ts
 * @role Exchanges an OAuth authorization code for an active user session.
 * @inputs input: AuthCallbackInput
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"
import { mergeGuestCartToUser } from "@/lib/actions/cart"

import { getValidationDetails } from "../../validation"
import type { AuthCallbackInput } from "../types"
import { authCallbackSchema } from "../schemas"
import { COOKIES_KEYS, LOGIN_METHODS } from "@/lib/config/app_config"

/**
 * تستبدل رمز OAuth بجلسة مستخدم نشطة وتعيد رسالة الخطأ الخام عند الفشل.
 */
export async function handleAuthCallback(
  input: AuthCallbackInput
): Promise<ApiResult<null> & { errorDescription?: string }> {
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
    const {
      data: { user: existingUser },
      error: existingUserError,
    } = await supabase.auth.getUser()

    if (!existingUser) {
      const rawError = error ?? existingUserError
      if (rawError) {
        console.error("[handleAuthCallback] OAuth failed", {
          code: rawError.code,
          status: rawError.status,
          name: rawError.name,
          message: rawError.message,
        })

        return {
          success: false,
          error: (rawError.code ?? "EXCHANGE_OAUTH_CODE_ERROR") as ActionErrorKey,
          errorDescription: rawError.message,
        }
      }

      return {
        success: false,
        error: "HANDLE_OAUTH_CALLBACK_ERROR",
        errorDescription: "No active user returned after OAuth callback.",
      }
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