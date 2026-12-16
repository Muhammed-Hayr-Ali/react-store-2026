/**
 * @file lib/actions/storage/index.ts
 * @role Public barrel exports for Supabase Storage image types, schemas, helpers, and server actions.
 */

export type {
  BucketStorageImage,
  UploadBucketImageInput,
  DeleteBucketImagesInput,
  DeleteBucketImagesResult,
} from "./types"

export {
  DEFAULT_MAX_IMAGE_BYTES,
  IMAGE_FILE_PATTERN,
  bucketNameSchema,
  listBucketImagesSchema,
  uploadBucketImageSchema,
  deleteBucketImagesSchema,
  type ListBucketImagesInput,
  type ValidatedUploadBucketImageInput,
  type ValidatedDeleteBucketImagesInput,
} from "./schemas"

export {
  sanitizeSlugPrefix,
  buildPublicBucketUrl,
  extractBucketObjectPath,
} from "./_helpers"

export { listBucketImages } from "./list-bucket-images"
export { uploadBucketImage } from "./upload-bucket-image"
export { deleteBucketImages } from "./delete-bucket-images"