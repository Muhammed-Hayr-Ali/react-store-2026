import crypto from "node:crypto"
import { cookies } from "next/headers"

const GUEST_CART_COOKIE_NAME = "marketna_guest_cart"
const MAX_COOKIE_ITEMS = 50
const MAX_ITEM_QUANTITY = 999
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 14 // 14 يوماً
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface GuestCartItem {
  productId: string
  variantId: string | null
  quantity: number
}

interface EncryptedCartPayload {
  iv: string
  tag: string
  data: string
}

function getEncryptionKey(): Buffer {
  const secret = process.env.CART_COOKIE_SECRET
  if (!secret || secret.length < 16) {
    throw new Error("CART_COOKIE_SECRET is missing or too short")
  }
  return crypto.createHash("sha256").update(secret).digest()
}

function normalizeUuid(value: unknown): string | null {
  if (typeof value !== "string") return null
  const trimmed = value.trim()
  return UUID_REGEX.test(trimmed) ? trimmed : null
}

function sanitizeGuestCartItems(raw: unknown): GuestCartItem[] {
  if (!Array.isArray(raw)) return []

  const mergedMap = new Map<string, GuestCartItem>()

  for (const entry of raw.slice(0, MAX_COOKIE_ITEMS)) {
    if (!entry || typeof entry !== "object") continue
    const candidate = entry as Record<string, unknown>

    const productId = normalizeUuid(candidate.productId)
    const variantId = normalizeUuid(candidate.variantId)
    const rawQty = Number(candidate.quantity)

    if (!productId || !Number.isFinite(rawQty) || rawQty <= 0) {
      continue
    }

    const quantity = Math.min(Math.floor(rawQty), MAX_ITEM_QUANTITY)
    const key = `${productId}:${variantId ?? ""}`
    const existing = mergedMap.get(key)

    mergedMap.set(key, {
      productId,
      variantId,
      quantity: existing
        ? Math.min(existing.quantity + quantity, MAX_ITEM_QUANTITY)
        : quantity,
    })
  }

  return Array.from(mergedMap.values())
}

function encryptGuestCart(items: GuestCartItem[]): string {
  const sanitized = sanitizeGuestCartItems(items)
  const key = getEncryptionKey()
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv)

  const plaintext = JSON.stringify(sanitized)
  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  const payload: EncryptedCartPayload = {
    iv: iv.toString("base64url"),
    tag: tag.toString("base64url"),
    data: encrypted.toString("base64url"),
  }

  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url")
}

function decryptGuestCart(token: string | undefined): GuestCartItem[] {
  if (!token) return []

  try {
    const key = getEncryptionKey()
    const decodedEnvelope = Buffer.from(token, "base64url").toString("utf8")
    const envelope = JSON.parse(decodedEnvelope) as Partial<EncryptedCartPayload>

    if (!envelope.iv || !envelope.tag || !envelope.data) {
      return []
    }

    const iv = Buffer.from(envelope.iv, "base64url")
    const tag = Buffer.from(envelope.tag, "base64url")
    const encrypted = Buffer.from(envelope.data, "base64url")

    if (iv.length !== 12 || tag.length !== 16 || encrypted.length === 0) {
      return []
    }

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv)
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8")

    return sanitizeGuestCartItems(JSON.parse(decrypted))
  } catch {
    return []
  }
}

export async function getGuestCartFromCookie(): Promise<GuestCartItem[]> {
  const cookieStore = await cookies()
  const cookieValue = cookieStore.get(GUEST_CART_COOKIE_NAME)?.value
  return decryptGuestCart(cookieValue)
}

export async function setGuestCartCookie(items: GuestCartItem[]): Promise<void> {
  const cookieStore = await cookies()
  const sanitized = sanitizeGuestCartItems(items)

  if (sanitized.length === 0) {
    cookieStore.delete(GUEST_CART_COOKIE_NAME)
    return
  }

  const token = encryptGuestCart(sanitized)

  cookieStore.set(GUEST_CART_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: COOKIE_MAX_AGE_SECONDS,
  })
}

export async function clearGuestCartCookie(): Promise<void> {
  const cookieStore = await cookies()
  cookieStore.delete(GUEST_CART_COOKIE_NAME)
}