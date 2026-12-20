// lib/backup/server.ts

import { NextResponse } from "next/server"
import { createClient as createSupabaseAdmin } from "@supabase/supabase-js"
import { hasPermission } from "@/lib/actions/role"
import { PERMISSIONS, type AppPermission } from "@/lib/actions/role/types"
import { createClient as createServerSupabase } from "@/lib/database/supabase/server"
import { BACKUP_TABLES, type BackupTableName } from "@/lib/backup/schema"

export {
  BACKUP_CONFIRM_PHRASE,
  BACKUP_MAX_PAYLOAD_BYTES,
} from "@/lib/backup/constants"

export function createBackupAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error("Missing Supabase admin environment variables")
  }

  return createSupabaseAdmin(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export async function authorizeBackupRequest(
  specificPermission: AppPermission
): Promise<
  | { ok: true; userId: string }
  | { ok: false; response: NextResponse }
> {
  const supabase = await createServerSupabase()
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 }),
    }
  }

  const allowed =
    (await hasPermission(PERMISSIONS.MANAGE_BACKUPS)) ||
    (await hasPermission(specificPermission))

  if (!allowed) {
    return {
      ok: false,
      response: NextResponse.json({ error: "FORBIDDEN" }, { status: 403 }),
    }
  }

  return { ok: true, userId: user.id }
}

export async function getBackupTableCounts(): Promise<
  Record<BackupTableName, number>
> {
  const admin = createBackupAdminClient()
  const entries = await Promise.all(
    BACKUP_TABLES.map(async (table) => {
      const { count, error } = await admin
        .from(table)
        .select("*", { count: "exact", head: true })

      if (error) {
        console.error(`[backup-counts] failed for table "${table}"`, error)
        throw new Error(`BACKUP_COUNTS_FAILED:${table}`)
      }

      return [table, count ?? 0] as const
    })
  )

  return Object.fromEntries(entries) as Record<BackupTableName, number>
}