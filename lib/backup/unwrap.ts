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

export async function unwrapBackupPayload(
  raw: unknown,
  passphrase?: string
): Promise<UnwrapResult> {
  if (!isEncryptedBackupEnvelope(raw)) {
    return { ok: true, payload: raw, wasEncrypted: false }
  }

  try {
    const payload = await decryptBackupEnvelope(raw, {
      passphrase,
      envKey: process.env.BACKUP_ENCRYPTION_KEY,
    })
    return { ok: true, payload, wasEncrypted: true }
  } catch (err) {
    if (err instanceof Error && err.message === "PASSPHRASE_REQUIRED") {
      return { ok: false, status: 400, error: "PASSPHRASE_REQUIRED" }
    }
    return { ok: false, status: 422, error: "DECRYPTION_FAILED" }
  }
}