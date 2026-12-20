import { NextRequest, NextResponse } from "next/server"
import { PERMISSIONS } from "@/lib/actions/role/types"
import {
  BACKUP_SCHEMA_VERSION,
  BACKUP_TABLES,
  computeBackupChecksum,
  type BackupBundle,
  type BackupTableName,
} from "@/lib/backup/schema"
import { encryptBackupBundle } from "@/lib/backup/crypto"
import {
  authorizeBackupRequest,
  createBackupAdminClient,
} from "@/lib/backup/server"

const PAGE_SIZE = 1000

async function fetchAllTableRows(
  admin: ReturnType<typeof createBackupAdminClient>,
  table: BackupTableName
): Promise<Record<string, unknown>[]> {
  const rows: Record<string, unknown>[] = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    const { data, error } = await admin
      .from(table)
      .select("*")
      .order("id", { ascending: true })
      .range(from, to)

    if (error) {
      throw new Error(`Failed to export table "${table}": ${error.message}`)
    }

    if (!data || data.length === 0) break
    rows.push(...(data as Record<string, unknown>[]))

    if (data.length < PAGE_SIZE) break
    from += PAGE_SIZE
  }

  return rows
}

export async function GET(request: NextRequest) {
  const auth = await authorizeBackupRequest(PERMISSIONS.EXPORT_BACKUP)
  if (!auth.ok) return auth.response

  try {
    const admin = createBackupAdminClient()
    const data = {} as BackupBundle["data"]
    const counts: Record<string, number> = {}

    for (const table of BACKUP_TABLES) {
      const rows = await fetchAllTableRows(admin, table)
      data[table] = rows
      counts[table] = rows.length
    }

    const checksum = await computeBackupChecksum(data)
    const createdAt = new Date().toISOString()

    const bundle: BackupBundle = {
      meta: {
        app: "marketna",
        schema_version: BACKUP_SCHEMA_VERSION,
        created_at: createdAt,
        tables: [...BACKUP_TABLES],
        counts,
        checksum_sha256: checksum,
      },
      data,
    }

    const safeDate = createdAt.slice(0, 10).replace(/[^0-9-]/g, "")
    const wantEncrypted = request.nextUrl.searchParams.get("encrypt") === "1"
    const passphrase = request.headers.get("x-backup-passphrase") ?? undefined
    const envKey = process.env.BACKUP_ENCRYPTION_KEY

    if (wantEncrypted || passphrase) {
      const envelope = await encryptBackupBundle(bundle, { passphrase, envKey })
      const filename = `marketna-backup-${safeDate}.enc.json`
      return new NextResponse(JSON.stringify(envelope), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
          "Cache-Control": "no-store, no-cache, must-revalidate",
          "X-Content-Type-Options": "nosniff",
        },
      })
    }

    const filename = `marketna-backup-${safeDate}.json`
    return new NextResponse(JSON.stringify(bundle, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store, no-cache, must-revalidate",
        "X-Content-Type-Options": "nosniff",
      },
    })
  } catch (error) {
    console.error("[backup-export]", error)
    const code =
      error instanceof Error && error.message === "ENCRYPTION_KEY_MISSING"
        ? "ENCRYPTION_KEY_MISSING"
        : "BACKUP_EXPORT_FAILED"
    return NextResponse.json(
      { error: code },
      { status: code === "ENCRYPTION_KEY_MISSING" ? 400 : 500 }
    )
  }
}