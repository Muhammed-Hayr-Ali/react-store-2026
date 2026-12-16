/**
 * @file lib/actions/storage/_helpers.ts
 * @role Internal path and public URL helpers for Supabase Storage image actions.
 */

export function sanitizeSlugPrefix(raw: string): string {
  return (
    raw
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "image"
  )
}

export function buildPublicBucketUrl(
  supabaseUrl: string,
  bucket: string,
  objectPath: string
): string {
  const cleanBase = supabaseUrl.replace(/\/+$/, "")
  const encodedPath = objectPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")
  return `${cleanBase}/storage/v1/object/public/${bucket}/${encodedPath}`
}

export function extractBucketObjectPath(
  bucket: string,
  imageUrl: string | null | undefined
): string | null {
  const cleanBucket = bucket.trim().toLowerCase()
  if (!cleanBucket || !imageUrl) return null

  const trimmed = imageUrl.trim()
  if (!trimmed) return null

  const marker = `/storage/v1/object/public/${cleanBucket}/`
  const idx = trimmed.indexOf(marker)
  if (idx === -1) return null

  const rawPath = trimmed.slice(idx + marker.length).split("?")[0]
  return rawPath ? decodeURIComponent(rawPath) : null
}