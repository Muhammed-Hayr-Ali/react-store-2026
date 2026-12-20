// lib/backup/unwrap.ts

import {
  decryptBackupEnvelope,
  isEncryptedBackupEnvelope,
} from "@/lib/backup/crypto"

export type UnwrapResult =
  | { ok: true; payload: unknown; wasEncrypted: boolean }
  | {
      ok: false
      status: 400 | 422
      error: "PASSPHRASE_REQUIRED" | "DECRYPTION_FAILED"
    }

const BASE64_REGEX = /^[A-Za-z0-9+/=\r\n]+$/

function normalizeCandidate(raw: unknown): unknown {
  if (typeof raw !== "string") return raw
  const trimmed = raw.trim()
  if (!trimmed) return raw

  if (trimmed.startsWith("{")) {
    try {
      return JSON.parse(trimmed)
    } catch {
      return raw
    }
  }

  const compact = trimmed.replace(/\s+/g, "")
  if (compact.length % 4 !== 0 || !BASE64_REGEX.test(compact)) {
    return raw
  }

  try {
    const decoded =
      typeof Buffer !== "undefined"
        ? Buffer.from(compact, "base64").toString("utf8")
        : atob(compact)
    const parsed = JSON.parse(decoded)
    return isEncryptedBackupEnvelope(parsed) ? parsed : raw
  } catch {
    return raw
  }
}

export async function unwrapBackupPayload(
  raw: unknown,
  passphrase?: string
): Promise<UnwrapResult> {
  const candidate = normalizeCandidate(raw)

  if (!isEncryptedBackupEnvelope(candidate)) {
    return { ok: true, payload: candidate, wasEncrypted: false }
  }

  const normalizedPassphrase =
    typeof passphrase === "string" && passphrase.trim().length > 0
      ? passphrase.trim()
      : undefined

  const currentEnvKey = process.env.BACKUP_ENCRYPTION_KEY

  try {
    const payload = await decryptBackupEnvelope(candidate, {
      passphrase: normalizedPassphrase,
      envKey: currentEnvKey,
    })
    return { ok: true, payload, wasEncrypted: true }
  } catch (err) {
    // إذا كان الغلاف من نوع key-env وفشل مع مفتاح البيئة الحالي، جرّب المفتاح اليدوي كبديل طوارئ
    if (
      normalizedPassphrase &&
      candidate.kdf === "key-env" &&
      normalizedPassphrase !== currentEnvKey
    ) {
      try {
        const payload = await decryptBackupEnvelope(candidate, {
          envKey: normalizedPassphrase,
        })
        return { ok: true, payload, wasEncrypted: true }
      } catch {
        // يُعالج كفشل فك تشفير بالأسفل
      }
    }

    if (err instanceof Error && err.message === "PASSPHRASE_REQUIRED") {
      return { ok: false, status: 400, error: "PASSPHRASE_REQUIRED" }
    }
    return { ok: false, status: 422, error: "DECRYPTION_FAILED" }
  }
}