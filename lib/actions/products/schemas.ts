/**
 * @file lib/actions/products/schemas.ts
 * @role Zod validation schemas for products with product-level pricing/inventory
 *       and a required default image.
 * @inputs None (types/schemas/re-exports only).
 * @outputs createProductSchema, updateProductSchema, and their input types.
 */
import { z } from "zod"

// ============================================================================
// اللبنات الأساسية (Building Blocks)
// ============================================================================

const variantBaseSchema = z
  .object({
    // معرّف المتغير الموجود؛ يغيب عن المتغيرات الجديدة
    id: z.string().uuid("INVALID_VARIANT_ID").optional(),
    sku: z.string().trim().toUpperCase().nullable().optional(),
    name: z.string().trim().optional(),
    attributes: z.record(z.string(), z.string()).optional(),
    image_url: z.string().trim().nullable().optional(),
    barcode: z.string().trim().nullable().optional(),
    price: z.number().min(0, "PRICE_MUST_BE_POSITIVE"),
    compare_at_price: z.number().min(0).nullable().optional(),
    stock_quantity: z.number().int().min(0, "STOCK_MUST_BE_POSITIVE"),
    track_inventory: z.boolean(),
    low_stock_threshold: z.number().int().min(0),
    expiration_date: z
      .union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "INVALID_EXPIRATION_DATE"),
      ])
      .nullable()
      .optional(),
    is_active: z.boolean(),
    sort_order: z.number().int().min(0),
  })
  .refine(
    (data) => {
      if (
        data.compare_at_price !== null &&
        data.compare_at_price !== undefined &&
        !isNaN(data.compare_at_price)
      ) {
        return data.compare_at_price > data.price
      }
      return true
    },
    {
      message: "COMPARE_AT_PRICE_MUST_BE_GREATER",
      path: ["compare_at_price"],
    }
  )

// ============================================================================
// 1. النوع الأول: إنشاء منتج (Create Product)
// ============================================================================

export const createProductSchema = z
  .object({
    category_id: z.string().uuid("INVALID_CATEGORY_ID"),
    brand_id: z.string().uuid("INVALID_BRAND_ID"),
    name: z.string().trim().min(1, "NAME_REQUIRED"),
    slug: z
      .string()
      .min(1, "SLUG_REQUIRED")
      .regex(/^[a-z0-9-]+$/, "SLUG_INVALID_FORMAT"),
    description: z.string().nullable().optional(),
    default_image_url: z.string().trim().min(1, "IMAGE_LINK_INVALID"),
    barcode: z.string().trim().nullable().optional(),
    sku: z.string().trim().toUpperCase().nullable().optional(),
    default_price: z.number().min(0).nullable().optional(),
    price: z.number().min(0, "PRICE_MUST_BE_POSITIVE"),
    compare_at_price: z.number().min(0).nullable().optional(),
    stock_quantity: z.number().int().min(0, "STOCK_MUST_BE_POSITIVE"),
    low_stock_threshold: z.number().int().min(0),
    track_inventory: z.boolean(),
    expiration_date: z
      .union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "INVALID_EXPIRATION_DATE"),
      ])
      .nullable()
      .optional(),
    meta_title: z.string().max(70, "META_TITLE_TOO_LONG").nullable().optional(),
    meta_description: z.string().nullable().optional(),
    is_active: z.boolean(),
    is_featured: z.boolean(),
    // المتغيرات اختيارية: المنتج البسيط يُرسل مصفوفة فارغة
    variants: z.array(variantBaseSchema),
  })
  .refine(
    (data) =>
      data.compare_at_price === null ||
      data.compare_at_price === undefined ||
      data.compare_at_price > data.price,
    {
      message: "COMPARE_AT_PRICE_MUST_BE_GREATER",
      path: ["compare_at_price"],
    }
  )
  .superRefine((data, ctx) => {
    const seenSkus = new Set<string>()

    data.variants.forEach((variant, index) => {
      const normalizedSku = variant.sku?.trim().toUpperCase()
      if (!normalizedSku) return

      if (seenSkus.has(normalizedSku)) {
        ctx.addIssue({
          code: "custom",
          message: "DUPLICATE_VARIANT_SKU",
          path: ["variants", index, "sku"],
        })
      } else {
        seenSkus.add(normalizedSku)
      }
    })
  })

export type CreateProductInput = z.infer<typeof createProductSchema>

// ============================================================================
// 2. النوع الثاني: تحديث منتج (Update Product)
// ============================================================================

export const updateProductSchema = createProductSchema.extend({
  id: z.string().uuid("INVALID_ID"),
})

export type UpdateProductInput = z.infer<typeof updateProductSchema>

// Product-assistant schemas are available here for backward compatibility.
export * from "./assistant/schemas"
