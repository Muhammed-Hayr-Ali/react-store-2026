/**
 * @file lib/actions/brands/schemas.ts
 * @role Zod v4 validation schemas for Brands form inputs and mutations.
 * @inputs None (types/schemas/re-exports only).
 * @outputs brandSchema, updateBrandSchema, brandIdSchema, getBrandsSchema, types.
 */
import { z } from "zod"

const INVALID_NUMBER = Symbol("INVALID_NUMBER")

function parseSafeIntValue(val: unknown): number | typeof INVALID_NUMBER {
  if (typeof val === "bigint") {
    const num = Number(val)
    return Number.isSafeInteger(num) ? num : INVALID_NUMBER
  }
  if (typeof val === "number") {
    return Number.isInteger(val) && Number.isSafeInteger(val)
      ? val
      : INVALID_NUMBER
  }
  if (typeof val === "string") {
    const trimmed = val.trim()
    if (!trimmed) return INVALID_NUMBER
    const parsed = Number(trimmed)
    return Number.isInteger(parsed) && Number.isSafeInteger(parsed)
      ? parsed
      : INVALID_NUMBER
  }
  return INVALID_NUMBER
}

const safeSortOrder = z
  .union([z.number(), z.string(), z.bigint(), z.undefined()])
  .transform((val, ctx) => {
    if (val === undefined) return 0
    const parsed = parseSafeIntValue(val)
    if (parsed === INVALID_NUMBER) {
      ctx.addIssue({ code: "custom", message: "INVALID_SORT_ORDER" })
      return z.NEVER
    }
    return parsed
  })

const nullableTrimmedString = (maxLen: number) =>
  z
    .union([z.string(), z.null(), z.undefined()])
    .transform((val) => {
      if (val === null || val === undefined) return null
      const trimmed = val.trim()
      return trimmed.length > 0 ? trimmed : null
    })
    .refine((val) => val === null || val.length <= maxLen, {
      message: "TEXT_TOO_LONG",
    })

const nullableImageUrl = z
  .union([z.string(), z.null(), z.undefined()])
  .transform((val, ctx) => {
    if (val === null || val === undefined) return null
    const trimmed = val.trim()
    if (!trimmed) return null

    if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
      return trimmed
    }

    try {
      const parsed = new URL(trimmed)
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return trimmed
      }
    } catch {
      // يسقط إلى إضافة الخطأ بالأسفل
    }

    ctx.addIssue({ code: "custom", message: "INVALID_IMAGE_URL" })
    return z.NEVER
  })

export const brandSchema = z.object({
  name: z.string().trim().min(1, "NAME_REQUIRED").max(255),
  name_ar: nullableTrimmedString(255),
  slug: z
    .string()
    .trim()
    .min(1, "SLUG_REQUIRED")
    .max(255)
    .regex(/^[a-z0-9-]+\$/, "SLUG_INVALID_FORMAT"),
  description: nullableTrimmedString(5000),
  description_ar: nullableTrimmedString(5000),
  image_url: nullableImageUrl,
  image_alt: nullableTrimmedString(255),
  is_active: z.boolean().default(true),
  sort_order: safeSortOrder,
  meta_title: nullableTrimmedString(255),
  meta_description: nullableTrimmedString(5000),
})

export type BrandFormValues = z.infer<typeof brandSchema>

export const updateBrandSchema = brandSchema.extend({
  id: z.string().uuid("INVALID_BRAND_ID"),
})

export type UpdateBrandInput = z.infer<typeof updateBrandSchema>

export const brandIdSchema = z.object({
  id: z.string().uuid("INVALID_BRAND_ID"),
})

export type BrandIdInput = z.infer<typeof brandIdSchema>

export const getBrandsSchema = z.object({
  includeInactive: z.boolean().optional().default(false),
})

export type GetBrandsInput = z.input<typeof getBrandsSchema>