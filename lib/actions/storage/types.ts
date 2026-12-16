/**
 * @file lib/actions/storage/types.ts
 * @role Shared TypeScript interfaces and input/output contracts for Supabase Storage image actions.
 */

export interface BucketStorageImage {
  name: string
  path: string
  url: string
}

export interface UploadBucketImageInput {
  bucket: string
  file: File
  prefix?: string
  folder?: string
  maxBytes?: number
}

export interface DeleteBucketImagesInput {
  bucket: string
  paths?: (string | null | undefined)[]
  urls?: (string | null | undefined)[]
}

export interface DeleteBucketImagesResult {
  deletedPaths: string[]
}