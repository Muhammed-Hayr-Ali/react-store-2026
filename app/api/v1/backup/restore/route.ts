// app/api/v1/backup/restore/route.ts

import { NextRequest, NextResponse } from "next/server"
import { z } from "zod"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { verifyBackupBundle } from "@/lib/backup/schema"
import { unwrapBackupPayload } from "@/lib/backup/unwrap"
import {
  authorizeBackupRequest,
  BACKUP_CONFIRM_PHRASE,
  BACKUP_MAX_PAYLOAD_BYTES,
  createBackupAdminClient,
} from "@/lib/backup/server"

const textEncoder = new TextEncoder()
const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "X-Robots-Tag": "noindex, nofollow",
}

const restoreRequestSchema = z.object({
  confirm: z.literal(BACKUP_CONFIRM_PHRASE),
  mode: z.enum(["upsert", "replace"]).default("upsert"),
  passphrase: z.string().trim().min(1).optional(),
  bundle: z.unknown(),
})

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

  let body: unknown
  try {
    body = JSON.parse(rawText)
  } catch {
    return NextResponse.json(
      { error: "INVALID_JSON" },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const parsedRequest = restoreRequestSchema.safeParse(body)
  if (!parsedRequest.success) {
    return NextResponse.json(
      { error: "CONFIRMATION_REQUIRED", expected: BACKUP_CONFIRM_PHRASE },
      { status: 400, headers: NO_STORE_HEADERS }
    )
  }

  const unwrapped = await unwrapBackupPayload(
    parsedRequest.data.bundle,
    parsedRequest.data.passphrase
  )
  if (!unwrapped.ok) {
    return NextResponse.json(
      { error: unwrapped.error },
      { status: unwrapped.status, headers: NO_STORE_HEADERS }
    )
  }

  const verified = await verifyBackupBundle(unwrapped.payload)
  if (!verified.ok) {
    return NextResponse.json(
      { error: verified.error },
      { status: 422, headers: NO_STORE_HEADERS }
    )
  }

  try {
    const admin = createBackupAdminClient()
    const { data, error } = await admin.rpc("restore_marketna_backup", {
      p_bundle: verified.bundle,
      p_mode: parsedRequest.data.mode,
    })

    if (error) {
      console.error("[backup-restore] RPC failed", {
        userId: auth.userId,
        mode: parsedRequest.data.mode,
        encrypted: unwrapped.wasEncrypted,
        error,
      })
      return NextResponse.json(
        { error: "BACKUP_RESTORE_FAILED" },
        { status: 500, headers: NO_STORE_HEADERS }
      )
    }

    return NextResponse.json(
      {
        ok: true,
        mode: parsedRequest.data.mode,
        encrypted: unwrapped.wasEncrypted,
        restored_by: auth.userId,
        result: data,
      },
      { headers: NO_STORE_HEADERS }
    )
  } catch (error) {
    console.error("[backup-restore]", error)
    return NextResponse.json(
      { error: "BACKUP_RESTORE_FAILED" },
      { status: 500, headers: NO_STORE_HEADERS }
    )
  }
}