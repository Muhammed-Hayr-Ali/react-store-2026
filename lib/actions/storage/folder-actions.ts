/**
 * @file lib/actions/storage/folder-actions.ts
 * @role Unified Server Action for folder operations in Supabase Storage buckets:
 *       list, create, rename (move), copy, stats, and delete/empty.
 */
"use server"

import { createClient } from "@supabase/supabase-js"
import { revalidatePath } from "next/cache"

import type { ApiResult } from "@/lib/actions/types/utils"
import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import { createServerClient } from "@/lib/database/supabase/server"

const KEEP_FILE_NAME = ".keep"
const KEEP_CONTENT_TYPE = "application/octet-stream"
const KEEP_PAYLOAD = Buffer.from([0])
const LIST_PAGE_SIZE = 100
const REMOVE_BATCH_SIZE = 100

const DEFAULT_ALLOWED_BUCKETS = new Set([
  "public",
  "avatars",
  "brands",
  "categories",
  "promo-banners",
  "products",
])

export type FolderOperation =
  | "list"
  | "create"
  | "rename"
  | "copy"
  | "stats"
  | "delete"

export interface FolderEntry {
  name: string
  path: string
  kind: "folder" | "file"
  size: number
  mimeType: string | null
  updatedAt: string | null
  publicUrl: string | null
}

export interface FolderStats {
  folderPath: string
  fileCount: number
  subFolderCount: number
  totalBytes: number
}

export interface FolderActionInput {
  action: FolderOperation
  bucket: string
  /** Current folder path (e.g. "" for root, or "brands/featured"). */
  folder?: string
  /** New folder name when creating or renaming in place. */
  newName?: string
  /** Target folder path when renaming/moving or copying to another path. */
  targetFolder?: string
  /** For `delete`: true deletes the folder and all its contents; false deletes only files inside it. */
  recursive?: boolean
  /** Optional path to revalidate after mutations. */
  revalidate?: string
}

export type FolderActionResult =
  | { action: "list"; items: FolderEntry[] }
  | { action: "create"; folderPath: string; keepFilePath: string }
  | { action: "rename"; fromFolder: string; toFolder: string; movedCount: number }
  | { action: "copy"; fromFolder: string; toFolder: string; copiedCount: number }
  | { action: "stats"; stats: FolderStats }
  | { action: "delete"; folderPath: string; deletedCount: number }

function normalizeFolderPath(raw?: string | null): string {
  if (!raw) return ""
  return raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")
}

function sanitizeSegment(raw: string): string {
  return raw
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")
}

function isSafeRelativePath(path: string): boolean {
  if (!path) return true
  const segments = path.split("/")
  return segments.every((seg) => seg.length > 0 && seg !== "." && seg !== "..")
}

function getParentFolder(folderPath: string): string {
  const idx = folderPath.lastIndexOf("/")
  return idx === -1 ? "" : folderPath.slice(0, idx)
}

function joinStoragePath(folder: string, name: string): string {
  const cleanFolder = normalizeFolderPath(folder)
  const cleanName = sanitizeSegment(name)
  if (!cleanFolder) return cleanName
  if (!cleanName) return cleanFolder
  return `${cleanFolder}/${cleanName}`
}

function getStorageClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (url && serviceKey) {
    return createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
  }

  return null
}

/**
 * Recursively collects all file paths under `prefix` (excluding `.keep` unless `includeKeep` is true).
 */
async function collectFilesRecursively(
  storage: ReturnType<
    NonNullable<ReturnType<typeof getStorageClient>>["storage"]["from"]
  >,
  prefix: string,
  includeKeep = false
): Promise<{
  files: { path: string; size: number; mimeType: string | null }[]
  subFolderCount: number
}> {
  const collected: { path: string; size: number; mimeType: string | null }[] = []
  let subFolderCount = 0
  let offset = 0

  while (true) {
    const { data, error } = await storage.list(prefix || undefined, {
      limit: LIST_PAGE_SIZE,
      offset,
      sortBy: { column: "name", order: "asc" },
    })

    if (error) {
      throw new Error(error.message)
    }

    if (!data || data.length === 0) break

    for (const entry of data) {
      if (!entry.name) continue
      const childPath = prefix ? `${prefix}/${entry.name}` : entry.name

      // In Supabase Storage list(), folders have `id === null` and no metadata
      const isFolder = entry.id === null && !entry.metadata
      if (isFolder) {
        subFolderCount += 1
        const nested = await collectFilesRecursively(
          storage,
          childPath,
          includeKeep
        )
        collected.push(...nested.files)
        subFolderCount += nested.subFolderCount
      } else {
        if (!includeKeep && entry.name === KEEP_FILE_NAME) continue
        const meta = (entry.metadata ?? {}) as {
          size?: number
          mimetype?: string
        }
        collected.push({
          path: childPath,
          size: typeof meta.size === "number" ? meta.size : 0,
          mimeType: typeof meta.mimetype === "string" ? meta.mimetype : null,
        })
      }
    }

    if (data.length < LIST_PAGE_SIZE) break
    offset += LIST_PAGE_SIZE
  }

  return { files: collected, subFolderCount }
}

async function removePathsInBatches(
  storage: ReturnType<
    NonNullable<ReturnType<typeof getStorageClient>>["storage"]["from"]
  >,
  paths: string[]
): Promise<number> {
  let deleted = 0
  for (let i = 0; i < paths.length; i += REMOVE_BATCH_SIZE) {
    const chunk = paths.slice(i, i + REMOVE_BATCH_SIZE)
    const { error } = await storage.remove(chunk)
    if (error) {
      throw new Error(error.message)
    }
    deleted += chunk.length
  }
  return deleted
}

export async function manageStorageFolder(
  input: FolderActionInput
): Promise<ApiResult<FolderActionResult>> {
  const bucket = input.bucket?.trim()
  if (!bucket || !DEFAULT_ALLOWED_BUCKETS.has(bucket)) {
    return { success: false, error: "INVALID_BUCKET" }
  }

  const folder = normalizeFolderPath(input.folder)
  if (!isSafeRelativePath(folder)) {
    return { success: false, error: "INVALID_FOLDER_PATH" }
  }

  // Write/destructive operations require management permission
  if (input.action !== "list" && input.action !== "stats") {
    const denied = await requirePermission(PERMISSIONS.MANAGE_PROMO_BANNERS)
    if (denied) return denied
  }

  const adminClient = getStorageClient()
  const client = adminClient ?? (await createServerClient())
  const storage = client.storage.from(bucket)

  try {
    switch (input.action) {
      case "list": {
        const items: FolderEntry[] = []
        let offset = 0

        while (true) {
          const { data, error } = await storage.list(folder || undefined, {
            limit: LIST_PAGE_SIZE,
            offset,
            sortBy: { column: "name", order: "asc" },
          })

          if (error) {
            return { success: false, error: "LIST_FOLDER_ERROR" }
          }

          if (!data || data.length === 0) break

          for (const entry of data) {
            if (!entry.name || entry.name === KEEP_FILE_NAME) continue
            const entryPath = folder ? `${folder}/${entry.name}` : entry.name
            const isFolder = entry.id === null && !entry.metadata

            if (isFolder) {
              items.push({
                name: entry.name,
                path: entryPath,
                kind: "folder",
                size: 0,
                mimeType: null,
                updatedAt: entry.updated_at ?? null,
                publicUrl: null,
              })
            } else {
              const meta = (entry.metadata ?? {}) as {
                size?: number
                mimetype?: string
              }
              const { data: urlData } = storage.getPublicUrl(entryPath)
              items.push({
                name: entry.name,
                path: entryPath,
                kind: "file",
                size: typeof meta.size === "number" ? meta.size : 0,
                mimeType:
                  typeof meta.mimetype === "string" ? meta.mimetype : null,
                updatedAt: entry.updated_at ?? null,
                publicUrl: urlData.publicUrl || null,
              })
            }
          }

          if (data.length < LIST_PAGE_SIZE) break
          offset += LIST_PAGE_SIZE
        }

        return {
          success: true,
          data: { action: "list", items },
        }
      }

      case "create": {
        const cleanNewName = sanitizeSegment(input.newName ?? "")
        if (!cleanNewName || !isSafeRelativePath(cleanNewName)) {
          return { success: false, error: "INVALID_FOLDER_NAME" }
        }

        const targetFolderPath = joinStoragePath(folder, cleanNewName)
        const keepFilePath = `${targetFolderPath}/${KEEP_FILE_NAME}`

        const { error } = await storage.upload(keepFilePath, KEEP_PAYLOAD, {
          contentType: KEEP_CONTENT_TYPE,
          upsert: true,
        })

        if (error) {
          console.error("[manageStorageFolder:create] Upload failed:", {
            bucket,
            keepFilePath,
            contentType: KEEP_CONTENT_TYPE,
            error,
          })
          return { success: false, error: "CREATE_FOLDER_ERROR" }
        }

        if (input.revalidate) revalidatePath(input.revalidate)

        return {
          success: true,
          data: {
            action: "create",
            folderPath: targetFolderPath,
            keepFilePath,
          },
        }
      }

      case "rename": {
        if (!folder) {
          return { success: false, error: "CANNOT_RENAME_ROOT_FOLDER" }
        }

        const destinationFolder = input.targetFolder
          ? normalizeFolderPath(input.targetFolder)
          : joinStoragePath(
              getParentFolder(folder),
              sanitizeSegment(input.newName ?? "")
            )

        if (
          !destinationFolder ||
          !isSafeRelativePath(destinationFolder) ||
          destinationFolder === folder
        ) {
          return { success: false, error: "INVALID_TARGET_FOLDER" }
        }

        if (destinationFolder.startsWith(`${folder}/`)) {
          return { success: false, error: "CANNOT_MOVE_INTO_SELF" }
        }

        const { files } = await collectFilesRecursively(storage, folder, true)
        let movedCount = 0

        for (const file of files) {
          const relativePart = file.path.slice(folder.length + 1)
          const nextPath = `${destinationFolder}/${relativePart}`

          const { error: moveError } = await storage.move(file.path, nextPath)
          if (moveError) {
            return { success: false, error: "RENAME_FOLDER_ERROR" }
          }
          movedCount += 1
        }

        if (input.revalidate) revalidatePath(input.revalidate)

        return {
          success: true,
          data: {
            action: "rename",
            fromFolder: folder,
            toFolder: destinationFolder,
            movedCount,
          },
        }
      }

      case "copy": {
        if (!folder) {
          return { success: false, error: "CANNOT_COPY_ROOT_FOLDER" }
        }

        const destinationFolder = normalizeFolderPath(input.targetFolder)
        if (
          !destinationFolder ||
          !isSafeRelativePath(destinationFolder) ||
          destinationFolder === folder
        ) {
          return { success: false, error: "INVALID_TARGET_FOLDER" }
        }

        if (destinationFolder.startsWith(`${folder}/`)) {
          return { success: false, error: "CANNOT_COPY_INTO_SELF" }
        }

        const { files } = await collectFilesRecursively(storage, folder, false)
        let copiedCount = 0

        for (const file of files) {
          const relativePart = file.path.slice(folder.length + 1)
          const nextPath = `${destinationFolder}/${relativePart}`

          const { error: copyError } = await storage.copy(file.path, nextPath)
          if (copyError) {
            return { success: false, error: "COPY_FOLDER_ERROR" }
          }
          copiedCount += 1
        }

        if (input.revalidate) revalidatePath(input.revalidate)

        return {
          success: true,
          data: {
            action: "copy",
            fromFolder: folder,
            toFolder: destinationFolder,
            copiedCount,
          },
        }
      }

      case "stats": {
        const { files, subFolderCount } = await collectFilesRecursively(
          storage,
          folder,
          false
        )
        const totalBytes = files.reduce((sum, item) => sum + item.size, 0)

        return {
          success: true,
          data: {
            action: "stats",
            stats: {
              folderPath: folder,
              fileCount: files.length,
              subFolderCount,
              totalBytes,
            },
          },
        }
      }

      case "delete": {
        if (!folder) {
          return { success: false, error: "CANNOT_DELETE_ROOT_FOLDER" }
        }

        const includeKeep = input.recursive !== false
        const { files } = await collectFilesRecursively(
          storage,
          folder,
          includeKeep
        )
        const pathsToDelete = files.map((f) => f.path)
        const deletedCount =
          pathsToDelete.length > 0
            ? await removePathsInBatches(storage, pathsToDelete)
            : 0

        if (input.revalidate) revalidatePath(input.revalidate)

        return {
          success: true,
          data: {
            action: "delete",
            folderPath: folder,
            deletedCount,
          },
        }
      }
    }
  } catch (err) {
    console.error("[manageStorageFolder] Unexpected error:", err)
    return { success: false, error: "FOLDER_OPERATION_FAILED" }
  }
}