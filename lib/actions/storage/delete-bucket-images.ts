"use server"

/**
 * @file lib/actions/storage/delete-bucket-images.ts
 * @role Server action to delete one or multiple image files from a Supabase Storage bucket.
 */

import { createServerClient } from "@/lib/database/supabase/server"
import type { ApiResult } from "@/lib/actions/types/utils"
import type {
  DeleteBucketImagesInput,
  DeleteBucketImagesResult,
} from "./types"
import { deleteBucketImagesSchema } from "./schemas"
import { extractBucketObjectPath } from "./_helpers"

export async function deleteBucketImages(
  input: DeleteBucketImagesInput
): Promise<ApiResult<DeleteBucketImagesResult>> {
  try {
    const parsed = deleteBucketImagesSchema.safeParse(input)
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]
      if (firstIssue?.path[0] === "bucket") {
        return { success: false, error: "INVALID_PARAMETERS" }
      }
      return { success: false, error: "INVALID_IMAGE_URL_ERROR" }
    }

    const { bucket, paths = [], urls = [] } = parsed.data

    const extractedPaths = [
      ...paths.map((p) => p?.trim() || ""),
      ...urls.map((u) => extractBucketObjectPath(bucket, u) || ""),
    ]

    const uniquePaths = Array.from(new Set(extractedPaths.filter(Boolean)))
    if (uniquePaths.length === 0) {
      return { success: false, error: "INVALID_IMAGE_URL_ERROR" }
    }

    const supabase = await createServerClient()
    const { error } = await supabase.storage
      .from(bucket)
      .remove(uniquePaths)

    if (error) {
      return { success: false, error: "DATABASE_ERROR" }
    }

    return { success: true, data: { deletedPaths: uniquePaths } }
  } catch {
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}