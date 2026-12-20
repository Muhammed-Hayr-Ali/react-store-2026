import { NextRequest, NextResponse } from "next/server"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { BACKUP_TABLES, verifyBackupBundle } from "@/lib/backup/schema"
import {
  authorizeBackupRequest,
  BACKUP_MAX_PAYLOAD_BYTES,
} from "@/lib/backup/server"

const textEncoder = new TextEncoder()

export async function POST(request: NextRequest) {
  const auth = await authorizeBackupRequest(PERMISSIONS.RESTORE_BACKUP)
  if (!auth.ok) return auth.response

  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > BACKUP_MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 })
  }

  let rawText: string
  try {
    rawText = await request.text()
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 })
  }

  if (textEncoder.encode(rawText).byteLength > BACKUP_MAX_PAYLOAD_BYTES) {
    return NextResponse.json({ error: "PAYLOAD_TOO_LARGE" }, { status: 413 })
  }

  let rawBody: unknown
  try {
    rawBody = JSON.parse(rawText)
  } catch {
    return NextResponse.json({ error: "INVALID_JSON" }, { status: 400 })
  }

  const verified = await verifyBackupBundle(rawBody)
  if (!verified.ok) {
    return NextResponse.json(
      { valid: false, error: verified.error },
      { status: 422, headers: { "Cache-Control": "no-store" } }
    )
  }

  const { bundle } = verified
  const tables = BACKUP_TABLES.map((table) => {
    const rows = bundle.data[table] ?? []
    const metaCount = bundle.meta.counts[table] ?? rows.length
    return {
      table,
      rows_in_bundle: rows.length,
      meta_count: metaCount,
      count_mismatch: rows.length !== metaCount,
    }
  })

  return NextResponse.json(
    {
      valid: true,
      meta: bundle.meta,
      total_rows: tables.reduce((sum, item) => sum + item.rows_in_bundle, 0),
      tables,
    },
    { headers: { "Cache-Control": "no-store" } }
  )
}