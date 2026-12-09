/**
 * @file lib/actions/account/types.ts
 * @role Shared types and avatar storage helpers for account mutations.
 * @inputs None.
 * @outputs Types, constants, and helper functions.
 */

export type ProfileRow = {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
  phone: string | null
  avatar: string | null
  updated_at: string | null
}

export type UploadedAvatarResult = {
  avatarUrl: string
}

export const AVATAR_BUCKET = "avatars"
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024
export const ALLOWED_AVATAR_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
])

export function extractAvatarStoragePath(
  avatarUrl: string | null | undefined
): string | null {
  if (!avatarUrl) return null

  const marker = `/storage/v1/object/public/${AVATAR_BUCKET}/`
  const index = avatarUrl.indexOf(marker)
  if (index === -1) return null

  const rawPath = avatarUrl.slice(index + marker.length).split("?")[0]
  return rawPath ? decodeURIComponent(rawPath) : null
}

export function getAvatarFileExtension(file: File): string {
  const fromMime = file.type.split("/")[1]?.toLowerCase()
  if (fromMime === "jpeg") return "jpg"
  if (fromMime) return fromMime.replace(/[^a-z0-9]/g, "")

  const fromName = file.name.split(".").pop()?.toLowerCase()
  return fromName || "jpg"
}