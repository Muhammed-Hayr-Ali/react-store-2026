/**
 * @file lib/actions/authentication/mutations/mobile-password-reset-flow.ts
 * @role Verifies a password-reset OTP and consumes it atomically.
 * @inputs input: unknown
 * @outputs Promise<ApiResult<unknown>>
 */
"use server"

import { z } from "zod"

import type { ActionErrorKey } from "@/lib/actions/error-keys"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createAdminClient } from "@/lib/database/supabase/admin"

import {
  normalizeOtpEmail,
  otpMatches,
  OTP_LOCK_MINUTES,
  OTP_MAX_ATTEMPTS,
} from "../password-reset-otp"

const otpCodeField = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "INVALID_OTP_FORMAT")

const verifyOtpSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otpCode: otpCodeField,
})

const confirmResetSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  otpCode: otpCodeField,
  password: z.string().min(8, "PASSWORD_TOO_SHORT"),
})

interface ActiveTokenRow {
  id: string
  user_id: string
  otp_hash: string | null
  attempts: number
  locked_until: string | null
}

type TokenLookup =
  | { status: "missing" }
  | { status: "locked"; lockedUntil: string }
  | { status: "found"; token: ActiveTokenRow }

async function findActiveToken(
  email: string
): Promise<{ lookup: TokenLookup } | { error: ActionErrorKey }> {
  const supabaseAdmin = createAdminClient()
  const nowIso = new Date().toISOString()

  const { data, error } = await supabaseAdmin
    .from("password_reset_tokens")
    .select("id, user_id, otp_hash, attempts, locked_until")
    .eq("email", email)
    .is("used_at", null)
    .gt("expires_at", nowIso)
    .not("otp_hash", "is", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    console.error("[password-reset] Active token lookup failed", {
      code: error.code,
      message: error.message,
    })
    return { error: "VERIFY_RESET_TOKEN_ERROR" }
  }

  if (!data) return { lookup: { status: "missing" } }

  const token = data as ActiveTokenRow

  if (token.locked_until && new Date(token.locked_until).getTime() > Date.now()) {
    return { lookup: { status: "locked", lockedUntil: token.locked_until } }
  }

  return { lookup: { status: "found", token } }
}

async function registerFailedAttempt(token: ActiveTokenRow): Promise<boolean> {
  const supabaseAdmin = createAdminClient()
  const nextAttempts = token.attempts + 1
  const shouldLock = nextAttempts >= OTP_MAX_ATTEMPTS
  const nowIso = new Date().toISOString()

  const { error } = await supabaseAdmin
    .from("password_reset_tokens")
    .update({
      attempts: nextAttempts,
      last_attempt_at: nowIso,
      ...(shouldLock && {
        locked_until: new Date(
          Date.now() + OTP_LOCK_MINUTES * 60 * 1000
        ).toISOString(),
      }),
    })
    .eq("id", token.id)

  if (error) {
    console.error("[password-reset] Failed to persist attempt counter", {
      code: error.code,
      message: error.message,
    })
  }

  return shouldLock
}

export async function verifyResetOtp(
  input: unknown
): Promise<ApiResult<{ valid: true }>> {
  const parsed = verifyOtpSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: "VALIDATION_ERROR" }
  }

  const email = normalizeOtpEmail(parsed.data.email)
  const { otpCode } = parsed.data

  try {
    const result = await findActiveToken(email)
    if ("error" in result) {
      return { success: false, error: result.error }
    }

    if (result.lookup.status === "missing") {
      return { success: false, error: "INVALID_OR_EXPIRED_OTP" }
    }

    if (result.lookup.status === "locked") {
      return { success: false, error: "OTP_LOCKED" }
    }

    const { token } = result.lookup

    if (!otpMatches(email, otpCode, token.otp_hash)) {
      const locked = await registerFailedAttempt(token)
      return {
        success: false,
        error: locked ? "OTP_LOCKED" : "INVALID_OR_EXPIRED_OTP",
      }
    }

    if (token.attempts > 0) {
      await createAdminClient()
        .from("password_reset_tokens")
        .update({ attempts: 0, last_attempt_at: null })
        .eq("id", token.id)
    }

    return { success: true, data: { valid: true } }
  } catch (error) {
    console.error("[verifyResetOtp] Unexpected error", error)
    return { success: false, error: "VERIFY_RESET_TOKEN_ERROR" }
  }
}

export async function confirmMobilePasswordReset(
  input: unknown
): Promise<ApiResult<null>> {
  const parsed = confirmResetSchema.safeParse(input)
  if (!parsed.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: {
        password: parsed.error.issues
          .filter((issue) => issue.path[0] === "password")
          .map((issue) => issue.message),
      },
    }
  }

  const email = normalizeOtpEmail(parsed.data.email)
  const { otpCode, password } = parsed.data

  try {
    const result = await findActiveToken(email)
    if ("error" in result) {
      return { success: false, error: result.error }
    }

    if (result.lookup.status === "missing") {
      return { success: false, error: "INVALID_OR_EXPIRED_OTP" }
    }

    if (result.lookup.status === "locked") {
      return { success: false, error: "OTP_LOCKED" }
    }

    const { token } = result.lookup

    if (!otpMatches(email, otpCode, token.otp_hash)) {
      const locked = await registerFailedAttempt(token)
      return {
        success: false,
        error: locked ? "OTP_LOCKED" : "INVALID_OR_EXPIRED_OTP",
      }
    }

    const supabaseAdmin = createAdminClient()

    const { data: claimed, error: claimError } = await supabaseAdmin
      .from("password_reset_tokens")
      .update({ used_at: new Date().toISOString() })
      .eq("id", token.id)
      .is("used_at", null)
      .select("id")
      .maybeSingle()

    if (claimError) {
      console.error("[confirmMobilePasswordReset] Token claim failed", {
        code: claimError.code,
        message: claimError.message,
      })
      return { success: false, error: "MARK_TOKEN_USED_ERROR" }
    }

    if (!claimed) {
      return { success: false, error: "INVALID_OR_EXPIRED_OTP" }
    }

    const { error: updateAuthError } =
      await supabaseAdmin.auth.admin.updateUserById(token.user_id, {
        password,
      })

    if (updateAuthError) {
      console.error("[confirmMobilePasswordReset] Password update failed", {
        message: updateAuthError.message,
      })

      const { error: releaseError } = await supabaseAdmin
        .from("password_reset_tokens")
        .update({ used_at: null })
        .eq("id", token.id)

      if (releaseError) {
        console.error(
          "[confirmMobilePasswordReset] Failed to release the claimed token",
          { code: releaseError.code, message: releaseError.message }
        )
      }

      return { success: false, error: "UPDATE_USER_PASSWORD_ERROR" }
    }

    return { success: true, data: null }
  } catch (error) {
    console.error("[confirmMobilePasswordReset] Unexpected error", error)
    return { success: false, error: "CONFIRM_PASSWORD_RESET_ERROR" }
  }
}