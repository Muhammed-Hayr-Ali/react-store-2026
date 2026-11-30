/**
 * @file lib/actions/brands/schemas.ts
 * @role Zod validation schemas for Brands form inputs and mutations.
 * @inputs None (types/schemas/re-exports only).
 * @outputs brandSchema, updateBrandSchema, brandIdSchema, brandSlugSchema, getBrandsSchema, BrandFormValues, UpdateBrandInput, BrandIdInput
 */
import { z } from "zod"

// Base Schema (Create)
export const brandSchema = z.object({
  name: z.string().min(1, "Name is required"),
  name_ar: z.string().nullable().optional(),
  slug: z
    .string()
    .min(1, "Slug is required")
    .regex(/^[a-z0-9-]+$/, "Slug must be lowercase alphanumeric with hyphens"),
  description: z.string().nullable().optional(),
  description_ar: z.string().nullable().optional(),
  image_url: z.string().url("Invalid image URL").nullable().optional(),
  image_alt: z.string().nullable().optional(),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().default(0),
  meta_title: z.string().nullable().optional(),
  meta_description: z.string().nullable().optional(),
})

export type BrandFormValues = z.infer<typeof brandSchema>

// Update Schema
export const updateBrandSchema = brandSchema.extend({
  id: z.string().uuid("Invalid brand ID"),
})

export type UpdateBrandInput = z.infer<typeof updateBrandSchema>

// ID Schema (for Delete & GetById)
export const brandIdSchema = z.object({
  id: z.string().uuid("Invalid brand ID"),
})

export type BrandIdInput = z.infer<typeof brandIdSchema>

// Slug Schema (for GetBySlug)


// Get List Schema (for GetBrands)
export const getBrandsSchema = z.object({
  includeInactive: z.boolean().optional().default(false),
})

export type GetBrandsInput = z.input<typeof getBrandsSchema>