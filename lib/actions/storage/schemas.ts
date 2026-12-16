/**
 * @file lib/actions/storage/schemas.ts
 * @role Zod validation schemas and shared constants for Supabase Storage image operations.
 */

import { z } from "zod"

export const DEFAULT_MAX_IMAGE_BYTES = 2 * 1024 * 1024
export const IMAGE_FILE_PATTERN = /\.(webp|png|jpe?g|avif)$/i

export const bucketNameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "INVALID_PARAMETERS")
  .max(63, "INVALID_PARAMETERS")
  .regex(/^[a-z0-9_-]+$/, "INVALID_PARAMETERS")

export const listBucketImagesSchema = z.object({
  bucket: bucketNameSchema,
  folder: z
    .string()
    .trim()
    .max(255)
    .optional()
    .default(""),
})

export const uploadBucketImageSchema = z.object({
  bucket: bucketNameSchema,
  file: z
    .custom<File>((val) => val instanceof File, {
      message: "VALIDATION_ERROR",
    })
    .refine(
      (file) => file.type === "image/webp" || file.type.startsWith("image/"),
      { message: "INVALID_IMAGE_URL_ERROR" }
    )
    .refine((file) => file.size > 0, {
      message: "VALIDATION_ERROR",
    }),
  prefix: z.string().trim().max(60).optional().default("image"),
  folder: z.string().trim().max(255).optional().default(""),
  maxBytes: z
    .number()
    .int()
    .positive()
    .max(20 * 1024 * 1024)
    .optional()
    .default(DEFAULT_MAX_IMAGE_BYTES),
})
  .superRefine((data, ctx) => {
    if (data.file.size > data.maxBytes) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "VALIDATION_ERROR",
        path: ["file"],
      })
    }
  })

export const deleteBucketImagesSchema = z
  .object({
    bucket: bucketNameSchema,
    paths: z.array(z.string().trim().nullable().optional()).optional(),
    urls: z.array(z.string().trim().nullable().optional()).optional(),
  })
  .refine(
    (data) =>
      (data.paths?.some((p) => Boolean(p)) ?? false) ||
      (data.urls?.some((u) => Boolean(u)) ?? false),
    {
      message: "INVALID_IMAGE_URL_ERROR",
      path: ["paths"],
    }
  )

export type ListBucketImagesInput = z.infer<typeof listBucketImagesSchema>
export type ValidatedUploadBucketImageInput = z.infer<
  typeof uploadBucketImageSchema
>
export type ValidatedDeleteBucketImagesInput = z.infer<
  typeof deleteBucketImagesSchema
>