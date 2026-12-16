"use server"

/**
 * @file lib/actions/storage/list-bucket-images.ts
 * @role Server action to list image assets from a specific Supabase Storage bucket.
 */

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { BucketStorageImage } from "./types"
import { IMAGE_FILE_PATTERN, listBucketImagesSchema } from "./schemas"
import { buildPublicBucketUrl } from "./_helpers"

export async function listBucketImages(
  bucket: string,
  folder = ""
): Promise<ApiResult<BucketStorageImage[]>> {
  try {
    const parsed = listBucketImagesSchema.safeParse({ bucket, folder })
    if (!parsed.success) {
      return { success: false, error: "INVALID_PARAMETERS" }
    }

    const { bucket: cleanBucket, folder: cleanFolder } = parsed.data
    const normalizedFolder = cleanFolder.replace(/^\/+|\/+$/g, "")

    const supabase = await createServerClient()
    const { data, error } = await supabase.storage
      .from(cleanBucket)
      .list(normalizedFolder, {
        limit: 100,
        sortBy: { column: "created_at", order: "desc" },
      })

    if (error) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
    const pathPrefix = normalizedFolder ? `${normalizedFolder}/` : ""

    const images: BucketStorageImage[] = (data ?? [])
      .filter(
        (item) =>
          Boolean(item.name) &&
          !item.name.startsWith(".") &&
          IMAGE_FILE_PATTERN.test(item.name)
      )
      .map((item) => {
        const objectPath = `${pathPrefix}${item.name}`
        return {
          name: item.name,
          path: objectPath,
          url: buildPublicBucketUrl(supabaseUrl, cleanBucket, objectPath),
        }
      })

    return { success: true, data: images }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}