"use server"

/**
 * @file lib/actions/storage/delete-bucket-images.ts
 * @role Server action to delete one or multiple image files from a Supabase Storage bucket.
 */

import { createAdminClient } from "@/lib/database/supabase/admin"
import { createClient } from "@/lib/database/supabase/server"
import { hasPermission, PERMISSIONS } from "@/lib/actions/role"
import type { ApiResult } from "@/lib/actions/types/utils"
import type {
  DeleteBucketImagesInput,
  DeleteBucketImagesResult,
} from "./types"
import { deleteBucketImagesSchema } from "./schemas"
import { extractBucketObjectPath } from "./_helpers"

function isOwnedUserFile(objectPath: string, userId: string): boolean {
  const clean = objectPath.replace(/^\/+/, "")
  return (
    clean.startsWith(`${userId}/`) ||
    clean.startsWith(`avatar_${userId}_`) ||
    clean === `avatar_${userId}`
  )
}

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
      ...paths.map((p) => p?.trim().replace(/^\/+/, "") || ""),
      ...urls.map((u) => (extractBucketObjectPath(bucket, u) || "").replace(/^\/+/, "")),
    ]

    const uniquePaths = Array.from(new Set(extractedPaths.filter(Boolean)))
    if (uniquePaths.length === 0) {
      return { success: false, error: "INVALID_IMAGE_URL_ERROR" }
    }

    const supabase = await createClient()
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser()

    if (authError || !user) {
      return { success: false, error: "AUTH_REQUIRED" }
    }

    const canModerateMedia =
      (await hasPermission(PERMISSIONS.DELETE_MEDIA)) ||
      (await hasPermission(PERMISSIONS.MANAGE_MEDIA))

    if (!canModerateMedia) {
      const ownsAllTargets = uniquePaths.every((targetPath) =>
        isOwnedUserFile(targetPath, user.id)
      )
      if (!ownsAllTargets) {
        return { success: false, error: "FORBIDDEN" }
      }
    }

    const storageClient = canModerateMedia ? createAdminClient() : supabase
    const { error } = await storageClient.storage
      .from(bucket)
      .remove(uniquePaths)

    if (error) {
      console.error("[deleteBucketImages] Storage remove failed", {
        bucket,
        uniquePaths,
        message: error.message,
      })
      return { success: false, error: "DELETE_BUCKET_IMAGES_ERROR" }
    }

    return { success: true, data: { deletedPaths: uniquePaths } }
  } catch (err) {
    console.error("[deleteBucketImages] Unexpected error", err)
    return { success: false, error: "UNEXPECTED_ERROR" }
  }
}