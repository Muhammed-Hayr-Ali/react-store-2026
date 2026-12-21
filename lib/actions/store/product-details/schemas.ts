/**
 * @file lib/actions/store/product-details/schemas.ts
 * @role Zod schemas for validating product slug input and normalizing raw product details rows.
 * @inputs raw: z.infer<typeof rawProductVariantSchema>
 * @outputs see signature
 */
import { z } from "zod"
import type { ProductAttributeValue, ProductAttributesMap } from "./types"

export const pricingCurrencySchema = z.enum(["SYP", "USD"]).nullable().optional()

export const productSlugSchema = z
  .string()
  .trim()
  .min(1, "Product slug is required.")
  .max(200, "Product slug is too long.")

const attributeValueSchema: z.ZodType<ProductAttributeValue> = z.union([
  z.string(),
  z.number().finite(),
  z.boolean(),
])

const attributesMapSchema: z.ZodType<ProductAttributesMap> = z.record(
  z.string(),
  attributeValueSchema
)

function parseAttributesMap(raw: unknown): ProductAttributesMap | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("Invalid variant attributes payload.")
  }
  const parsed = attributesMapSchema.safeParse(raw)
  if (!parsed.success) {
    throw new Error("Variant attributes contain unsupported value types.")
  }
  return parsed.data
}

export const categoryDetailSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  name_ar: z.string().nullable(),
  slug: z.string(),
  parent_id: z.string().nullable(),
  is_active: z.boolean().nullable(),
})

export const brandDetailSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  name_ar: z.string().nullable(),
  slug: z.string(),
  image_url: z.string().nullable(),
  image_alt: z.string().nullable(),
  is_active: z.boolean(),
})

export const rawProductVariantSchema = z.object({
  id: z.string().min(1),
  sku: z.string().nullable(),
  name: z.string().nullable(),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  stock_quantity: z.coerce.number().int(),
  track_inventory: z.boolean(),
  is_active: z.boolean(),
  attributes: z.unknown(),
  low_stock_threshold: z.coerce.number().int().nonnegative(),
  sort_order: z.coerce.number().int(),
  image_url: z.string().nullable(),
  pricing_currency: pricingCurrencySchema,
})

export function normalizeProductVariant(
  raw: z.infer<typeof rawProductVariantSchema>
) {
  return {
    ...raw,
    pricing_currency: raw.pricing_currency ?? null,
    attributes: parseAttributesMap(raw.attributes),
  }
}

export const rawProductRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  is_active: z.boolean(),
  is_featured: z.boolean(),
  created_at: z.string(),
  meta_title: z.string().nullable(),
  meta_description: z.string().nullable(),
  default_image_url: z.string(),
  sku: z.string().nullable(),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  stock_quantity: z.coerce.number().int(),
  low_stock_threshold: z.coerce.number().int().nonnegative(),
  track_inventory: z.boolean(),
  pricing_currency: pricingCurrencySchema,
})

export const fullProductDetailsSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  is_active: z.boolean(),
  is_featured: z.boolean(),
  created_at: z.string(),
  meta_title: z.string().nullable(),
  meta_description: z.string().nullable(),
  default_image_url: z.string(),
  sku: z.string().nullable(),
  price: z.number().finite().nonnegative(),
  compare_at_price: z.number().finite().nonnegative().nullable(),
  stock_quantity: z.number().int(),
  low_stock_threshold: z.number().int().nonnegative(),
  track_inventory: z.boolean(),
  pricing_currency: pricingCurrencySchema,
  category: categoryDetailSchema.nullable(),
  parent_category: categoryDetailSchema.nullable(),
  brand: brandDetailSchema.nullable(),
  product_variants: z.array(
    z.object({
      id: z.string().min(1),
      sku: z.string().nullable(),
      name: z.string().nullable(),
      price: z.number().finite().nonnegative(),
      compare_at_price: z.number().finite().nonnegative().nullable(),
      stock_quantity: z.number().int(),
      track_inventory: z.boolean(),
      is_active: z.boolean(),
      attributes: attributesMapSchema.nullable(),
      low_stock_threshold: z.number().int().nonnegative(),
      sort_order: z.number().int(),
      image_url: z.string().nullable(),
      pricing_currency: pricingCurrencySchema,
    })
  ),
  has_variants: z.boolean(),
})