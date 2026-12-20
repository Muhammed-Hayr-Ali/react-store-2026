/**
 * @file lib/actions/authentication/mutations/sign-up-with-password.ts
 * @role Registers a new user account with email and password credentials.
 * @inputs input: unknown
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import { revalidatePath } from "next/cache"
import { cookies } from "next/headers"
import React from "react"

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createServerClient } from "@/lib/database/supabase/server"
import { sendEmail } from "@/lib/services/email/send-email"
import { resolveEmailLocale } from "@/lib/services/email/locale"
import WelcomeEmail from "@/lib/services/email/templates/welcome-email"

import { getValidationDetails } from "../../validation"
import { signUpWithPasswordSchema } from "../schemas"
import { COOKIES_KEYS, LOGIN_METHODS } from "@/lib/config/app_config"
import { mergeGuestCartToUser } from "@/lib/actions/cart"

/**
 * تنشئ حسابًا جديدًا بالبريد الإلكتروني وكلمة المرور.
 */
export async function signUpWithPassword(
  input: unknown
): Promise<ApiResult<null>> {
  const validation = signUpWithPasswordSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const {
    firstName,
    lastName,
    email,
    password,
    phone,
    phone_verified,
    locale,
  } = validation.data

  const supabase = await createServerClient()

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        first_name: firstName,
        last_name: lastName,
        phone,
        phone_verified,
      },
    },
  })

  if (error) {
    console.error("[signUpWithPassword] Sign-up failed", {
      code: error.code,
      status: error.status,
      message: error.message,
    })

    const normalizedCode = (error.code ?? "").toLowerCase()
    const errorCode: ActionErrorKey =
      normalizedCode === "user_already_exists" ||
      error.message.includes("User already registered") ||
      error.status === 422
        ? "EMAIL_ALREADY_EXISTS"
        : "SIGN_UP_USER_ERROR"

    return { success: false, error: errorCode }
  }

  if (data.session) {
    try {
      await mergeGuestCartToUser()
    } catch (mergeError) {
      console.error("Failed to merge guest cart on sign-up:", mergeError)
    }
  }

  try {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    const emailLocale = resolveEmailLocale(locale)
    await sendEmail({
      to: email,
      subject:
        emailLocale === "ar"
          ? "أهلاً بك في عائلة Marketna! 🎉"
          : "Welcome to the Marketna family! 🎉",
      reactComponent: React.createElement(WelcomeEmail, {
        locale: emailLocale,
        userName: `${firstName} ${lastName}`,
        loginUrl: `${baseUrl}${APP_ROUTES.AUTH.LOGIN}`,
      }),
    })
  } catch (emailError) {
    console.error("Non-blocking email delivery error:", emailError)
  }

  const cookieStore = await cookies()
  cookieStore.set(COOKIES_KEYS.LOGIN_METHOD, LOGIN_METHODS.EMAIL)

  revalidatePath("/", "layout")

  return { success: true, data: null }
}