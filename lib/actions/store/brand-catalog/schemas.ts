/**
 * @file lib/actions/store/brand-catalog/schemas.ts
 * @role مخططات Zod للتحقق من مدخلات كتالوج العلامة التجارية وتطبيع صفوف Supabase.
 */
import { z } from "zod"

export const BRAND_PAGE_SIZE = 12
export const BRAND_MAX_PAGE = 1000

export const pricingCurrencySchema = z
  .enum(["SYP", "USD"])
  .nullable()
  .optional()

export const brandSlugInputSchema = z
  .string()
  .trim()
  .min(1, "Brand slug is required.")
  .max(200, "Brand slug is too long.")

export const brandDetailsRowSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string(),
  name_ar: z.string().nullable(),
  description: z.string().nullable(),
  description_ar: z.string().nullable(),
})

export const variantRowSchema = z.object({
  id: z.string().min(1),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  sort_order: z.coerce.number().int(),
  is_active: z.boolean(),
  image_url: z.string().nullable(),
  pricing_currency: pricingCurrencySchema,
  stock_quantity: z.coerce.number().int().nonnegative(),
  track_inventory: z.boolean(),
})

export const reviewRowSchema = z.object({
  rating: z.coerce.number().finite().min(0).max(5),
})

export const productCatalogRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  slug: z.string(),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  default_image_url: z.string().nullable(),
  pricing_currency: pricingCurrencySchema,
  stock_quantity: z.coerce.number().int().nonnegative(),
  track_inventory: z.boolean(),
  variants: z.array(variantRowSchema).default([]),
  reviews: z.array(reviewRowSchema).default([]),
})

export const brandCatalogPageSchema = z.object({
  brand: brandDetailsRowSchema.nullable(),
  products: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      slug: z.string(),
      variantId: z.string().nullable(),
      priceInCents: z.number().finite().nonnegative(),
      compareAtPriceInCents: z.number().finite().nonnegative().nullable(),
      pricingCurrency: z.enum(["SYP", "USD"]),
      stockQuantity: z.number().int().nonnegative(),
      trackInventory: z.boolean(),
      imageUrl: z.string().nullable(),
      imageAlt: z.string(),
      rating: z.number().finite().min(0).max(5),
      reviewCount: z.number().int().nonnegative(),
    })
  ),
  hasNext: z.boolean(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
})

export type BrandDetailsRow = z.infer<typeof brandDetailsRowSchema>
export type ProductCatalogRow = z.infer<typeof productCatalogRowSchema>