/**
 * @file lib/actions/authentication/password-reset-otp.ts
 * @role Shared helpers for the password-reset OTP flow: hashing, constant-time comparison and throttle constants.
 */
import "server-only"

import crypto from "node:crypto"

export const OTP_TTL_MINUTES = 15
export const OTP_MAX_ATTEMPTS = 5
export const OTP_LOCK_MINUTES = 15
export const OTP_MAX_ACTIVE_CODES = 5

export function normalizeOtpEmail(email: string): string {
  return email.trim().toLowerCase()
}

function getOtpPepper(): string {
  return process.env.OTP_HASH_SECRET || process.env.BACKUP_ENCRYPTION_KEY || ""
}

/**
 * يحسب بصمة الرمز باستخدام HMAC-SHA256 عند توفر مفتاح سري، أو SHA-256 كاحتياط.
 */
export function hashOtp(email: string, otpCode: string): string {
  const payload = `${normalizeOtpEmail(email)}:${otpCode.trim()}`
  const secret = getOtpPepper()

  if (secret) {
    return crypto.createHmac("sha256", secret).update(payload).digest("hex")
  }

  return crypto.createHash("sha256").update(payload).digest("hex")
}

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