// lib/backup/bundle.ts

import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@/lib/database/supabase/database.types"
import {
  BACKUP_SCHEMA_VERSION,
  BACKUP_TABLES,
  computeBackupChecksum,
  type BackupBundle,
  type BackupData,
  type BackupTableName,
} from "@/lib/backup/schema"

const PAGE_SIZE = 1000

async function fetchAllRows(
  admin: SupabaseClient<Database>,
  table: BackupTableName
): Promise<Array<Record<string, unknown>>> {
  const rows: Array<Record<string, unknown>> = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    const { data, error } = await admin
      .from(table)
      .select("*")
      .range(from, to)

    if (error) {
      console.error(`[backup-export] failed for table "${table}"`, error)
      throw new Error(`BACKUP_EXPORT_FAILED:${table}`)
    }

    const batch = (data ?? []) as Array<Record<string, unknown>>
    rows.push(...batch)

    if (batch.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return rows
}

export async function buildBackupBundle(
  admin: SupabaseClient<Database>,
  exportedByUserId: string
): Promise<BackupBundle> {
  if (!exportedByUserId.trim()) {
    throw new Error("BACKUP_EXPORT_INVALID_USER")
  }

  const entries = await Promise.all(
    BACKUP_TABLES.map(async (table) => {
      const rows = await fetchAllRows(admin, table)
      return [table, rows] as const
    })
  )

  const data = Object.fromEntries(entries) as unknown as BackupData
  const counts = Object.fromEntries(
    entries.map(([table, rows]) => [table, rows.length])
  ) as Record<BackupTableName, number>

  const checksum_sha256 = await computeBackupChecksum(data)

  return {
    meta: {
      app: "marketna",
      schema_version: BACKUP_SCHEMA_VERSION,
      created_at: new Date().toISOString(),
      tables: [...BACKUP_TABLES],
      counts,
      checksum_sha256,
    },
    data,
  }
}