/**
 * @file lib/actions/authentication/mutations/request-password-reset.ts
 * @role Initiates a password reset request and delivers a secure reset token via email.
 * @inputs input: unknown
 * @outputs Promise<ApiResult<null>>
 */
"use server"

import crypto from "crypto"
import React from "react"

import type { ApiResult } from "@/lib/actions/types/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { sendEmail } from "@/lib/services/email/send-email"
import { resolveEmailLocale } from "@/lib/services/email/locale"
import ResetPasswordEmail from "@/lib/services/email/templates/reset-password-email"

import { getValidationDetails } from "../../validation"
import { requestPasswordResetSchema } from "../schemas"

/**
 * تنشئ رمز استعادة كلمة المرور وترسل رابط الاستعادة بالبريد.
 */
export async function requestPasswordReset(
  input: unknown
): Promise<ApiResult<null>> {
  const validation = requestPasswordResetSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { email } = validation.data
  const normalizedEmail = email.trim().toLowerCase()

  try {
    const supabaseAdmin = createAdminClient()

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, first_name, email")
      .eq("email", normalizedEmail)
      .single()

    if (profileError || !profile) {
      return { success: true, data: null }
    }

    const token = crypto.randomUUID()
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000)

    const { error: dbError } = await supabaseAdmin
      .from("password_reset_tokens")
      .insert({
        user_id: profile.id,
        email: profile.email ?? normalizedEmail,
        token,
        expires_at: expiresAt.toISOString(),
      })

    if (dbError) {
      console.error("[requestPasswordReset] Token insert failed", {
        code: dbError.code,
        message: dbError.message,
      })
      return { success: false, error: "CREATE_RESET_TOKEN_ERROR" }
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
    const resetUrl = `${baseUrl}${APP_ROUTES.AUTH.RESET_PASSWORD}?token=${token}`
    const emailLocale = resolveEmailLocale(validation.data.locale)

    await sendEmail({
      to: normalizedEmail,
      subject:
        emailLocale === "ar"
          ? "استعادة كلمة المرور 🔒"
          : "Reset your password 🔒",
      reactComponent: React.createElement(ResetPasswordEmail, {
        locale: emailLocale,
        firstName:
          profile.first_name || (emailLocale === "ar" ? "عميلنا" : "Customer"),
        resetUrl,
      }),
    })

    return { success: true, data: null }
  } catch (error) {
    console.error("[requestPasswordReset] Unexpected error", error)
    return { success: false, error: "REQUEST_PASSWORD_RESET_ERROR" }
  }
}