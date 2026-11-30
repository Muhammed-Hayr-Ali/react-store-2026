/**
 * @file lib/actions/authentication/mutations/request-mobile-password-reset-otp.ts
 * @role Issues a password-reset OTP for a registered email address. The code is sent by email and only its hash is persisted. The endpoint is intentionally rate limi...
 * @inputs input: unknown
 * @outputs Promise<ApiResult<RequestMobileOtpResult>>
 */
"use server"



import crypto from "crypto"
import React from "react"
import { z } from "zod"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"
import { resolveEmailLocale } from "@/lib/services/email/locale"
import { sendEmail } from "@/lib/services/email/send-email"
import ResetPasswordOtpEmail from "@/lib/services/email/templates/reset-password-otp-email"

import {
  hashOtp,
  normalizeOtpEmail,
  OTP_MAX_ACTIVE_CODES,
  OTP_TTL_MINUTES,
} from "../password-reset-otp"

const requestMobileOtpSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  locale: z.string().optional(),
})

export interface RequestMobileOtpResult {
  retryAfterSeconds?: number
}

export async function requestMobilePasswordResetOtp(
  input: unknown
): Promise<ApiResult<RequestMobileOtpResult>> {
  const parsed = requestMobileOtpSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
    }
  }

  const { email, locale } = parsed.data
  const normalizedEmail = normalizeOtpEmail(email)
  const emailLocale = resolveEmailLocale(locale)

  try {
    const supabaseAdmin = createAdminClient()

    const { data: profile, error: profileError } = await supabaseAdmin
      .from("profiles")
      .select("id, first_name, email")
      .eq("email", normalizedEmail)
      .single()

    // تجنب كشف وجود البريد الإلكتروني في النظام
    if (profileError || !profile) {
      return { success: true, data: {} }
    }

    const nowIso = new Date().toISOString()

    // جلب الأكواد غير المستخدمة وغير المنتهية للمستخدم
    const { data: activeTokens, error: activeError } = await supabaseAdmin
      .from("password_reset_tokens")
      .select("id, expires_at, created_at")
      .eq("user_id", profile.id)
      .is("used_at", null)
      .gt("expires_at", nowIso)
      .order("expires_at", { ascending: true })

    if (activeError) {
      console.error("[requestMobilePasswordResetOtp] Active code lookup failed", {
        code: activeError.code,
        message: activeError.message,
      })
      return { success: false, error: "CHECK_ACTIVE_CODES_ERROR" }
    }

    if (activeTokens && activeTokens.length >= OTP_MAX_ACTIVE_CODES) {
      const earliestExpiryMs = new Date(activeTokens[0].expires_at).getTime()
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((earliestExpiryMs - Date.now()) / 1000)
      )

      return {
        success: false,
        error: "OTP_RATE_LIMIT_EXCEEDED",
        fieldErrors: {
          retryAfterSeconds: [String(retryAfterSeconds)],
        },
      }
    }

    const otpCode = crypto.randomInt(100000, 1000000).toString()
    const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000)

    const { error: insertError } = await supabaseAdmin
      .from("password_reset_tokens")
      .insert({
        user_id: profile.id,
        email: profile.email ?? normalizedEmail,
        // لا يُخزَّن الرمز نصاً صريحاً — فقط بصمته
        otp_code: null,
        otp_hash: hashOtp(normalizedEmail, otpCode),
        attempts: 0,
        token: crypto.randomUUID(),
        expires_at: expiresAt.toISOString(),
      })

    if (insertError) {
      console.error("[requestMobilePasswordResetOtp] Token insert failed", {
        code: insertError.code,
        message: insertError.message,
      })
      return { success: false, error: "CREATE_RESET_TOKEN_ERROR" }
    }

    await sendEmail({
      to: normalizedEmail,
      subject:
        emailLocale === "ar"
          ? "رمز التحقق لاستعادة كلمة المرور 🔒"
          : "Your password reset verification code 🔒",
      reactComponent: React.createElement(ResetPasswordOtpEmail, {
        locale: emailLocale,
        firstName:
          profile.first_name || (emailLocale === "ar" ? "عميلنا" : "Customer"),
        otpCode,
        expiresInMinutes: OTP_TTL_MINUTES,
      }),
    })

    return { success: true, data: {} }
  } catch (error) {
    console.error("[requestMobilePasswordResetOtp] Unexpected error", error)
    return { success: false, error: "REQUEST_PASSWORD_RESET_ERROR" }
  }
}
