// lib/backup/crypto.ts

import { z } from "zod"
import type { BackupBundle } from "./schema"

export const BACKUP_ENCRYPTION_ALG = "AES-256-GCM" as const
const PBKDF2_ITERATIONS = 250_000
const MIN_PBKDF2_ITERATIONS = 100_000
const MAX_PBKDF2_ITERATIONS = 1_000_000

export const encryptedBackupEnvelopeSchema = z.object({
  app: z.literal("marketna"),
  encrypted: z.literal(true),
  alg: z.literal(BACKUP_ENCRYPTION_ALG),
  kdf: z.enum(["pbkdf2-sha256", "key-env"]),
  iterations: z.number().int().min(0).max(MAX_PBKDF2_ITERATIONS),
  salt_b64: z.string().min(1),
  iv_b64: z.string().min(1),
  ciphertext_b64: z.string().min(1),
  created_at: z.string().datetime(),
})

export type EncryptedBackupEnvelope = z.infer<typeof encryptedBackupEnvelopeSchema>

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64")
  }
  let bin = ""
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

function fromBase64(b64: string): Uint8Array {
  const normalized = b64.trim()
  if (!normalized || normalized.length % 4 === 1) {
    throw new Error("INVALID_BASE64")
  }
  if (typeof Buffer !== "undefined") {
    const buf = Buffer.from(normalized, "base64")
    if (buf.length === 0) throw new Error("INVALID_BASE64")
    return new Uint8Array(buf)
  }
  const bin = atob(normalized)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer
}

async function deriveKeyFromPassphrase(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const enc = new TextEncoder()
  const baseKey = await crypto.subtle.importKey(
    "raw",
    enc.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"]
  )
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

async function deriveKeyFromEnvSecret(
  secret: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const trimmed = secret.trim()
  if (!trimmed) throw new Error("ENCRYPTION_KEY_MISSING")

  const enc = new TextEncoder()
  const isHex32 = /^[0-9a-fA-F]{64}$/.test(trimmed)
  const rawMaterial = isHex32
    ? Uint8Array.from(trimmed.match(/.{2}/g)!.map((h) => parseInt(h, 16)))
    : enc.encode(trimmed)

  const hkdfKey = await crypto.subtle.importKey(
    "raw",
    toArrayBuffer(rawMaterial),
    "HKDF",
    false,
    ["deriveKey"]
  )
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: toArrayBuffer(salt),
      info: enc.encode("marketna-backup-v2"),
    },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  )
}

export function isEncryptedBackupEnvelope(
  raw: unknown
): raw is EncryptedBackupEnvelope {
  const parsed = encryptedBackupEnvelopeSchema.safeParse(raw)
  if (!parsed.success) return false

  try {
    const salt = fromBase64(parsed.data.salt_b64)
    const iv = fromBase64(parsed.data.iv_b64)
    const ciphertext = fromBase64(parsed.data.ciphertext_b64)
    return salt.length >= 8 && iv.length === 12 && ciphertext.length >= 16
  } catch {
    return false
  }
}

export async function encryptBackupBundle(
  bundle: BackupBundle,
  options: { passphrase?: string; envKey?: string }
): Promise<EncryptedBackupEnvelope> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const iv = crypto.getRandomValues(new Uint8Array(12))

  let key: CryptoKey
  let kdf: EncryptedBackupEnvelope["kdf"]
  let iterations = 0

  if (options.passphrase && options.passphrase.length > 0) {
    iterations = PBKDF2_ITERATIONS
    kdf = "pbkdf2-sha256"
    key = await deriveKeyFromPassphrase(options.passphrase, salt, iterations)
  } else if (options.envKey && options.envKey.trim().length > 0) {
    kdf = "key-env"
    key = await deriveKeyFromEnvSecret(options.envKey, salt)
  } else {
    throw new Error("ENCRYPTION_KEY_MISSING")
  }

  const plaintext = new TextEncoder().encode(JSON.stringify(bundle))
  const cipherBuffer = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(plaintext)
  )

  return {
    app: "marketna",
    encrypted: true,
    alg: BACKUP_ENCRYPTION_ALG,
    kdf,
    iterations,
    salt_b64: toBase64(salt),
    iv_b64: toBase64(iv),
    ciphertext_b64: toBase64(new Uint8Array(cipherBuffer)),
    created_at: new Date().toISOString(),
  }
}

export async function decryptBackupEnvelope(
  envelope: EncryptedBackupEnvelope,
  options: { passphrase?: string; envKey?: string }
): Promise<unknown> {
  const salt = fromBase64(envelope.salt_b64)
  const iv = fromBase64(envelope.iv_b64)
  const ciphertext = fromBase64(envelope.ciphertext_b64)

  let key: CryptoKey
  if (envelope.kdf === "pbkdf2-sha256") {
    if (!options.passphrase) throw new Error("PASSPHRASE_REQUIRED")
    const iterations =
      envelope.iterations >= MIN_PBKDF2_ITERATIONS
        ? envelope.iterations
        : PBKDF2_ITERATIONS
    key = await deriveKeyFromPassphrase(options.passphrase, salt, iterations)
  } else {
    if (!options.envKey) throw new Error("ENV_KEY_MISSING")
    key = await deriveKeyFromEnvSecret(options.envKey, salt)
  }

  const plainBuffer = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  )

  return JSON.parse(new TextDecoder().decode(plainBuffer))
}