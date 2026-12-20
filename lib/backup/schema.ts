// lib/backup/schema.ts

import { z } from "zod"

export const BACKUP_SCHEMA_VERSION = 2

export const BACKUP_TABLES = [
  "roles",
  "profiles",
  "user_roles",
  "categories",
  "brands",
  "products",
  "product_variants",
  "product_reviews",
  "wishlists",
  "carts",
  "cart_items",
  "exchange_rates",
  "promo_banners",
  "newsletter_subscribers",
  "addresses",
  "orders",
  "order_items",
  "support_tickets",
  "support_messages",
] as const

export type BackupTableName = (typeof BACKUP_TABLES)[number]

export const backupRowSchema = z.record(z.string(), z.unknown())

export const backupMetaSchema = z.object({
  app: z.literal("marketna"),
  schema_version: z.number().int().positive(),
  created_at: z.string().datetime(),
  tables: z.array(z.enum(BACKUP_TABLES)),
  counts: z.record(z.string(), z.number().int().nonnegative()),
  checksum_sha256: z.string().regex(/^[a-f0-9]{64}$/),
})

export const backupDataSchema = z.object({
  roles: z.array(backupRowSchema).default([]),
  profiles: z.array(backupRowSchema).default([]),
  user_roles: z.array(backupRowSchema).default([]),
  categories: z.array(backupRowSchema).default([]),
  brands: z.array(backupRowSchema).default([]),
  products: z.array(backupRowSchema).default([]),
  product_variants: z.array(backupRowSchema).default([]),
  product_reviews: z.array(backupRowSchema).default([]),
  wishlists: z.array(backupRowSchema).default([]),
  carts: z.array(backupRowSchema).default([]),
  cart_items: z.array(backupRowSchema).default([]),
  exchange_rates: z.array(backupRowSchema).default([]),
  promo_banners: z.array(backupRowSchema).default([]),
  newsletter_subscribers: z.array(backupRowSchema).default([]),
  addresses: z.array(backupRowSchema).default([]),
  orders: z.array(backupRowSchema).default([]),
  order_items: z.array(backupRowSchema).default([]),
  support_tickets: z.array(backupRowSchema).default([]),
  support_messages: z.array(backupRowSchema).default([]),
})

export const backupBundleSchema = z.object({
  meta: backupMetaSchema,
  data: backupDataSchema,
})

export type BackupBundle = z.infer<typeof backupBundleSchema>
export type BackupMeta = z.infer<typeof backupMetaSchema>
export type BackupData = z.infer<typeof backupDataSchema>

export type BackupVerifyError =
  | "INVALID_BACKUP_SCHEMA"
  | "UNSUPPORTED_SCHEMA_VERSION"
  | "CHECKSUM_MISMATCH"

export type VerifyBackupResult =
  | { ok: true; bundle: BackupBundle }
  | { ok: false; error: BackupVerifyError }

function canonicalizeForChecksum(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(canonicalizeForChecksum)
  }
  if (value !== null && typeof value === "object") {
    const sorted: Record<string, unknown> = {}
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      sorted[key] = canonicalizeForChecksum(
        (value as Record<string, unknown>)[key]
      )
    }
    return sorted
  }
  return value
}

export async function computeBackupChecksum(
  data: BackupData
): Promise<string> {
  const canonicalData = canonicalizeForChecksum(data)
  const encoded = new TextEncoder().encode(JSON.stringify(canonicalData))
  const digest = await crypto.subtle.digest("SHA-256", encoded)
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("")
}

export async function verifyBackupBundle(
  raw: unknown
): Promise<VerifyBackupResult> {
  const parsed = backupBundleSchema.safeParse(raw)
  if (!parsed.success) {
    return { ok: false, error: "INVALID_BACKUP_SCHEMA" }
  }

  const bundle = parsed.data
  if (bundle.meta.schema_version !== BACKUP_SCHEMA_VERSION) {
    return { ok: false, error: "UNSUPPORTED_SCHEMA_VERSION" }
  }

  const expectedChecksum = await computeBackupChecksum(bundle.data)
  if (expectedChecksum !== bundle.meta.checksum_sha256) {
    return { ok: false, error: "CHECKSUM_MISMATCH" }
  }

  return { ok: true, bundle }
}