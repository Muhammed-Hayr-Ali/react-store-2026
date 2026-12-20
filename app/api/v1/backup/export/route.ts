// app/api/v1/backup/export/route.ts

import { NextRequest, NextResponse } from "next/server"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { authorizeBackupRequest, createBackupAdminClient } from "@/lib/backup/server"
import { buildBackupBundle } from "@/lib/backup/bundle"
import { encryptBackupBundle } from "@/lib/backup/crypto"

export type ExportFormat = "env" | "passphrase" | "plain"

const EXPORT_HEADERS_BASE = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
}

function buildTimestampSlug(): string {
  return new Date().toISOString().replace(/[:.]/g, "-")
}

function normalizeFormat(value: unknown): ExportFormat {
  if (value === "passphrase" || value === "plain" || value === "env") {
    return value
  }
  return "env"
}

async function handleExport(options?: {
  format?: ExportFormat
  passphrase?: string
}) {
  const auth = await authorizeBackupRequest(PERMISSIONS.MANAGE_BACKUPS)
  if (!auth.ok) return auth.response

  const format = normalizeFormat(options?.format)
  const trimmedPassphrase =
    typeof options?.passphrase === "string" ? options.passphrase.trim() : ""

  const admin = createBackupAdminClient()
  const bundle = await buildBackupBundle(admin, auth.userId)
  const stamp = buildTimestampSlug()

  if (format === "plain") {
    const body = JSON.stringify(bundle, null, 2)
    return new NextResponse(body, {
      status: 200,
      headers: {
        ...EXPORT_HEADERS_BASE,
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="marketna-backup-${stamp}.json"`,
      },
    })
  }

  if (format === "passphrase") {
    if (trimmedPassphrase.length < 8) {
      return NextResponse.json(
        { error: "PASSPHRASE_TOO_SHORT" },
        { status: 400, headers: EXPORT_HEADERS_BASE }
      )
    }

    const envelope = await encryptBackupBundle(bundle, {
      passphrase: trimmedPassphrase,
    })
    return new NextResponse(JSON.stringify(envelope), {
      status: 200,
      headers: {
        ...EXPORT_HEADERS_BASE,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename="marketna-backup-protected-${stamp}.enc"`,
      },
    })
  }

  const envKey = process.env.BACKUP_ENCRYPTION_KEY
  if (!envKey) {
    return NextResponse.json(
      { error: "ENCRYPTION_KEY_MISSING" },
      { status: 500, headers: EXPORT_HEADERS_BASE }
    )
  }

  const envelope = await encryptBackupBundle(bundle, { envKey })
  return new NextResponse(JSON.stringify(envelope), {
    status: 200,
    headers: {
      ...EXPORT_HEADERS_BASE,
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="marketna-backup-${stamp}.enc"`,
    },
  })
}

export async function GET() {
  return handleExport({ format: "env" })
}

export async function POST(request: NextRequest) {
  let format: ExportFormat = "env"
  let passphrase: string | undefined

  try {
    const raw = await request.text()
    if (raw.trim().length > 0) {
      const parsed = JSON.parse(raw) as {
        format?: unknown
        passphrase?: unknown
      }
      format = normalizeFormat(parsed?.format)
      if (typeof parsed?.passphrase === "string") {
        passphrase = parsed.passphrase
      }
    }
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: EXPORT_HEADERS_BASE }
    )
  }

  return handleExport({ format, passphrase })
}