/**
 * @file lib/actions/authentication/password-reset-otp.ts
 * @description Shared helpers for the password-reset OTP flow: hashing,
 * constant-time comparison and the throttle constants.
 *
 * The OTP itself is never stored. `password_reset_tokens.otp_hash` keeps
 * SHA-256(email + ":" + code), so a database leak does not expose usable codes.
 */

import "server-only"

import crypto from "node:crypto"

/** نسخة منتهية الصلاحية */
export const OTP_TTL_MINUTES = 15

/** أقصى عدد محاولات تحقق خاطئة قبل قفل الرمز */
export const OTP_MAX_ATTEMPTS = 5

/** مدة القفل بعد استنفاد المحاولات */
export const OTP_LOCK_MINUTES = 15

/** أقصى عدد رموز نشطة لكل مستخدم */
export const OTP_MAX_ACTIVE_CODES = 5

export function normalizeOtpEmail(email: string): string {
  return email.trim().toLowerCase()
}

/**
 * يحسب بصمة الرمز. يُربط البريد بالرمز حتى لا يصلح رمز مستخدم لبريد آخر.
 */
export function hashOtp(email: string, otpCode: string): string {
  return crypto
    .createHash("sha256")
    .update(`${normalizeOtpEmail(email)}:${otpCode.trim()}`)
    .digest("hex")
}

/**
 * مقارنة ثابتة الزمن بين الرمز المُدخل والبصمة المخزّنة.
 */
export function otpMatches(
  email: string,
  otpCode: string,
  storedHash: string | null
): boolean {
  if (!storedHash) return false

  const candidate = Buffer.from(hashOtp(email, otpCode), "hex")
  const stored = Buffer.from(storedHash, "hex")

  if (candidate.length !== stored.length || stored.length === 0) {
    return false
  }

  return crypto.timingSafeEqual(candidate, stored)
}
