/**
 * @file lib/actions/authentication/mutations/sign-in-with-password.ts
 * @role Authenticates a user using email and password credentials.
 * @inputs input: unknown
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
import { signInWithPasswordSchema } from "../schemas"
import { COOKIES_KEYS, LOGIN_METHODS } from "@/lib/config/app_config"

/**
 * تسجل دخول المستخدم بالبريد الإلكتروني وكلمة المرور.
 */
export async function signInWithPassword(
  input: unknown
): Promise<ApiResult<null>> {
  const validation = signInWithPasswordSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { email, password } = validation.data

  const supabase = await createServerClient()

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  })

  if (error) {
    console.error("[signInWithPassword] Authentication failed", {
      code: error.code,
      status: error.status,
      message: error.message,
    })

    const normalizedCode = (error.code ?? "").toLowerCase()
    const normalizedMessage = error.message.toLowerCase()

    const errorCode: ActionErrorKey =
      normalizedCode === "user_banned" ||
      normalizedMessage.includes("user is banned") ||
      normalizedMessage.includes("banned")
        ? ("ACCOUNT_BANNED" as ActionErrorKey)
        : normalizedCode === "invalid_credentials" ||
            normalizedMessage.includes("invalid login credentials")
          ? "INVALID_CREDENTIALS"
          : normalizedCode === "email_not_confirmed" ||
              normalizedMessage.includes("email not confirmed")
            ? "EMAIL_NOT_CONFIRMED"
            : "SIGN_IN_USER_ERROR"

    return { success: false, error: errorCode }
  }

  if (!data.session || !data.user) {
    return {
      success: false,
      error: "SIGN_IN_USER_ERROR",
      fieldErrors: {
        auth: ["Authentication succeeded without an active session."],
      },
    }
  }

  try {
    await mergeGuestCartToUser()
  } catch (mergeError) {
    console.error("Failed to merge guest cart on sign-in:", mergeError)
  }

  const cookieStore = await cookies()
  cookieStore.set(COOKIES_KEYS.LOGIN_METHOD, LOGIN_METHODS.EMAIL)

  revalidatePath("/", "layout")

  return { success: true, data: null }
}