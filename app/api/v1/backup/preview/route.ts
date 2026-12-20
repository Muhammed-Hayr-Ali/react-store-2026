// app/api/v1/backup/preview/route.ts

import { NextRequest, NextResponse } from "next/server"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { BACKUP_TABLES, verifyBackupBundle } from "@/lib/backup/schema"
import { unwrapBackupPayload } from "@/lib/backup/unwrap"
import {
  authorizeBackupRequest,
  BACKUP_MAX_PAYLOAD_BYTES,
} from "@/lib/backup/server"

const textEncoder = new TextEncoder()
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
}

export async function POST(request: NextRequest) {
  const auth = await authorizeBackupRequest(PERMISSIONS.RESTORE_BACKUP)
  if (!auth.ok) return auth.response

  const contentLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(contentLength) && contentLength > BACKUP_MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: NO_STORE_HEADERS }
    )
  }

  let rawText: string
  try {
    rawText = await request.text()
  } catch {
    return NextResponse.json(
      { error: "INVALID_BODY" },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  if (textEncoder.encode(rawText).byteLength > BACKUP_MAX_PAYLOAD_BYTES) {
    return NextResponse.json(
      { error: "PAYLOAD_TOO_LARGE" },
      { status: 413, headers: NO_STORE_HEADERS }
    )
  }

  let rawBody: unknown
  try {
    rawBody = JSON.parse(rawText)
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const bodyObj =
    rawBody && typeof rawBody === "object"
      ? (rawBody as { bundle?: unknown; passphrase?: unknown })
      : null

  const rawPassphrase =
    typeof bodyObj?.passphrase === "string" ? bodyObj.passphrase.trim() : ""
  const passphrase = rawPassphrase.length > 0 ? rawPassphrase : undefined
  const bundleInput =
    bodyObj && "bundle" in bodyObj ? bodyObj.bundle : rawBody

  const unwrapped = await unwrapBackupPayload(bundleInput, passphrase)
  if (!unwrapped.ok) {
    return NextResponse.json(
      { valid: false, error: unwrapped.error },
      { status: unwrapped.status, headers: NO_STORE_HEADERS }
    )
  }

  const verified = await verifyBackupBundle(unwrapped.payload)
  if (!verified.ok) {
    return NextResponse.json(
      { valid: false, error: verified.error },
      { status: 422, headers: NO_STORE_HEADERS }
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
      encrypted: unwrapped.wasEncrypted,
      meta: bundle.meta,
      total_rows: tables.reduce((sum, item) => sum + item.rows_in_bundle, 0),
      tables,
    },
    { headers: NO_STORE_HEADERS }
  )
}