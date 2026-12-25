/**
 * @file lib/actions/storage/public-url.ts
 * @description Resolves public URLs for files stored in Supabase Storage buckets.
 */

const DEFAULT_BUCKET = "public"

function normalizeStoragePath(rawPath: string, bucket: string): string {
  const normalized = rawPath
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\/+|\/+$/g, "")
    .replace(/\/{2,}/g, "/")

  const bucketPrefix = `${bucket}/`
  return normalized.startsWith(bucketPrefix)
    ? normalized.slice(bucketPrefix.length)
    : normalized
}

/**
 * Returns a public URL for a storage path, a local public asset path,
 * or an existing absolute/preview URL.
 */
export function getStoragePublicUrl(
  path: string | null | undefined,
  bucket: string = DEFAULT_BUCKET
): string | null {
  if (!path) return null

  const trimmed = path.trim()
  if (!trimmed) return null

  // Preserve absolute URLs and browser preview/data URIs.
  if (/^(https?:\/\/|data:|blob:)/i.test(trimmed)) {
    return trimmed
  }

  // Preserve local files served from Next.js `public/`.
  if (trimmed.startsWith("/")) {
    return trimmed.replace(/\/{2,}/g, "/")
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "")
  const cleanPath = normalizeStoragePath(trimmed, bucket)

  if (!cleanPath) return null
  if (!supabaseUrl) return `/${cleanPath}`

  const encodedPath = cleanPath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/")

  return `${supabaseUrl}/storage/v1/object/public/${encodeURIComponent(bucket)}/${encodedPath}`
}

/**
 * Convenience wrapper for assets stored in the `site-assets` bucket.
 */
export function getSiteAssetUrl(
  path: string | null | undefined
): string | null {
  return getStoragePublicUrl(path, "site-assets")
}