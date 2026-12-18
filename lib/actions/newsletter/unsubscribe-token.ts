/**
 * @file lib/actions/newsletter/unsubscribe-token.ts
 * @role Creates, reads, and verifies encrypted 24-hour newsletter unsubscribe tokens and URLs.
 */
import "server-only"

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto"

import { createNewsletterSubscriberSchema } from "./schemas"

const TOKEN_LIFETIME_MS = 24 * 60 * 60 * 1000
const TOKEN_IV_LENGTH = 12
const TOKEN_AUTH_TAG_LENGTH = 16
const MAX_TOKEN_LENGTH = 2048

export interface NewsletterUnsubscribePayload {
  email: string
  issuedAt: number
}

export class NewsletterUnsubscribeConfigurationError extends Error {
  constructor() {
    super("NEWSLETTER_UNSUBSCRIBE_SECRET must be set to at least 32 characters")
    this.name = "NewsletterUnsubscribeConfigurationError"
  }
}

function getEncryptionKey(): Buffer {
  const secret = process.env.NEWSLETTER_UNSUBSCRIBE_SECRET
  if (!secret || secret.trim().length < 32) {
    throw new NewsletterUnsubscribeConfigurationError()
  }

  return createHash("sha256").update(secret.trim()).digest()
}

export function getAppBaseUrl(): string {
  const rawUrl = process.env.NEXT_PUBLIC_APP_URL?.trim()
  if (!rawUrl) return "http://localhost:3000"
  return rawUrl.replace(/\/+$/, "")
}

/**
 * تنشئ رمز إلغاء اشتراك مشفرًا ومحدود الصلاحية (24 ساعة).
 */
export function createNewsletterUnsubscribeToken(
  email: string,
  issuedAt = Date.now()
): string {
  const iv = randomBytes(TOKEN_IV_LENGTH)
  const cipher = createCipheriv("aes-256-gcm", getEncryptionKey(), iv)
  const encrypted = Buffer.concat([
    cipher.update(
      JSON.stringify({ email: email.trim().toLowerCase(), issuedAt }),
      "utf8"
    ),
    cipher.final(),
  ])

  return [
    iv.toString("base64url"),
    cipher.getAuthTag().toString("base64url"),
    encrypted.toString("base64url"),
  ].join(".")
}

export function buildUnsubscribeUrl(
  email: string,
  locale: "ar" | "en" = "en",
  issuedAt = Date.now()
): string {
  const token = createNewsletterUnsubscribeToken(email, issuedAt)
  const baseUrl = getAppBaseUrl()
  return `${baseUrl}/${locale}/newsletter/unsubscribe?token=${encodeURIComponent(token)}`
}

/**
 * تفك رمز إلغاء الاشتراك وتتحقق من سلامته وصلاحيته.
 */
export function readNewsletterUnsubscribeToken(
  token: string,
  now = Date.now()
): NewsletterUnsubscribePayload | null {
  if (!token || token.length > MAX_TOKEN_LENGTH) return null

  const parts = token.split(".")
  if (parts.length !== 3) return null

  const [encodedIv, encodedAuthTag, encodedCiphertext] = parts
  const iv = Buffer.from(encodedIv, "base64url")
  const authTag = Buffer.from(encodedAuthTag, "base64url")
  const ciphertext = Buffer.from(encodedCiphertext, "base64url")

  if (
    iv.length !== TOKEN_IV_LENGTH ||
    authTag.length !== TOKEN_AUTH_TAG_LENGTH ||
    ciphertext.length === 0
  ) {
    return null
  }

  let parsed: unknown
  try {
    const decipher = createDecipheriv("aes-256-gcm", getEncryptionKey(), iv)
    decipher.setAuthTag(authTag)
    const decrypted = Buffer.concat([
      decipher.update(ciphertext),
      decipher.final(),
    ]).toString("utf8")
    parsed = JSON.parse(decrypted)
  } catch (error) {
    if (error instanceof NewsletterUnsubscribeConfigurationError) {
      throw error
    }
    return null
  }

  if (
    typeof parsed !== "object" ||
    parsed === null ||
    !("email" in parsed) ||
    !("issuedAt" in parsed) ||
    typeof parsed.email !== "string" ||
    typeof parsed.issuedAt !== "number" ||
    !Number.isSafeInteger(parsed.issuedAt) ||
    parsed.issuedAt > now ||
    now - parsed.issuedAt >= TOKEN_LIFETIME_MS
  ) {
    return null
  }

  const emailValidation = createNewsletterSubscriberSchema.safeParse({
    email: parsed.email.trim().toLowerCase(),
  })
  if (!emailValidation.success) return null

  return {
    email: emailValidation.data.email,
    issuedAt: parsed.issuedAt,
  }
}

export function verifyUnsubscribeToken(
  token: string,
  now = Date.now()
): { email: string } | null {
  const payload = readNewsletterUnsubscribeToken(token, now)
  return payload ? { email: payload.email } : null
}