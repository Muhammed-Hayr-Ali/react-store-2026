"use server"

/**
 * @file lib/actions/storage/upload-bucket-image.ts
 * @role Server action to upload an image file (such as a cropped WebP) to a Supabase Storage bucket.
 */

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import type { BucketStorageImage, UploadBucketImageInput } from "./types"
import { uploadBucketImageSchema } from "./schemas"
import { buildPublicBucketUrl, sanitizeSlugPrefix } from "./_helpers"

export async function uploadBucketImage(
  input: UploadBucketImageInput | FormData
): Promise<ApiResult<BucketStorageImage>> {
  try {
    const rawInput =
      input instanceof FormData
        ? {
            bucket: String(input.get("bucket") ?? ""),
            file: input.get("file"),
            prefix: input.get("prefix") ? String(input.get("prefix")) : undefined,
            folder: input.get("folder") ? String(input.get("folder")) : undefined,
            maxBytes: input.get("maxBytes")
              ? Number(input.get("maxBytes"))
              : undefined,
          }
        : input

    const parsed = uploadBucketImageSchema.safeParse(rawInput)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      if (firstIssue?.path[0] === "bucket") {
        return { success: false, error: "INVALID_PARAMETERS" }
      }
      if (firstIssue?.message === "INVALID_IMAGE_URL_ERROR") {
        return { success: false, error: "INVALID_IMAGE_URL_ERROR" }
      }
      return { success: false, error: "VALIDATION_ERROR" }
    }

    const { bucket, file, prefix, folder } = parsed.data
    const slugPart = sanitizeSlugPrefix(prefix)
    const normalizedFolder = folder.replace(/^\/+|\/+$/g, "")
    const fileName = `${slugPart}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.webp`
    const objectPath = normalizedFolder
      ? `${normalizedFolder}/${fileName}`
      : fileName

    const supabase = await createServerClient()
    const { data, error } = await supabase.storage
      .from(bucket)
      .upload(objectPath, file, {
        contentType: file.type || "image/webp",
        upsert: false,
      })

    if (error || !data?.path) {
      return { success: false, error: "CREATE_IMAGES_ERROR" }
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""
    return {
      success: true,
      data: {
        name: fileName,
        path: data.path,
        url: buildPublicBucketUrl(supabaseUrl, bucket, data.path),
      },
    }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}