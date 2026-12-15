/**
 * @file lib/utils/delivery-token.ts
 * @role Server-side HMAC-SHA256 generator and verifier for single-use Proof-of-Delivery QR tokens & 6-digit backup codes.
 */

import "server-only"
import crypto from "node:crypto"

function getSecret(): string {
  const secret =
    process.env.DELIVERY_CONFIRM_SECRET ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!secret) {
    throw new Error("Missing server secret for delivery token signing")
  }
  return secret
}

/**
 * يولّد توقيعاً قصيراً (16 حرفاً) وكوداً رقمياً من 6 أرقام مرتبطاً بمعرّف الطلب
 */
export function createDeliveryProofPayload(orderId: string): {
  token: string
  backupCode: string
} {
  const hmac = crypto
    .createHmac("sha256", getSecret())
    .update(`delivery-confirm:${orderId}`)
    .digest("hex")

  const sig = hmac.slice(0, 24)
  // تحويل أول 8 خانات سداسية عشريّة إلى رقم من 6 خانات ثابت للطلب
  const numeric = (parseInt(hmac.slice(0, 8), 16) % 900000) + 100000
  const backupCode = String(numeric)

  // الترميز بصيغة base64url: orderId.sig
  const raw = `${orderId}.${sig}`
  const token = Buffer.from(raw, "utf8").toString("base64url")

  return { token, backupCode }
}

/**
 * يفك التوكن ويتحقق من سلامة التوقيع ضد التلاعب باستخدام مقارنة زمنية ثابتة
 */
export function verifyDeliveryToken(token: string): {
  valid: boolean
  orderId: string | null
} {
  try {
    const decoded = Buffer.from(token, "base64url").toString("utf8")
    const dotIndex = decoded.lastIndexOf(".")
    if (dotIndex <= 0) return { valid: false, orderId: null }

    const orderId = decoded.slice(0, dotIndex)
    const providedSig = decoded.slice(dotIndex + 1)

    const { token: expectedToken } = createDeliveryProofPayload(orderId)
    const expectedDecoded = Buffer.from(expectedToken, "base64url").toString(
      "utf8"
    )
    const expectedSig = expectedDecoded.slice(
      expectedDecoded.lastIndexOf(".") + 1
    )

    const a = Buffer.from(providedSig, "utf8")
    const b = Buffer.from(expectedSig, "utf8")
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { valid: false, orderId: null }
    }

    return { valid: true, orderId }
  } catch {
    return { valid: false, orderId: null }
  }
}