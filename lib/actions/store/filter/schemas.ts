/**
 * @file lib/actions/store/filter/schemas.ts
 * @role مخططات Zod للتحقق من مدخلات الفلترة وتطبيع صفوف Supabase.
 */
import { z } from "zod"

export const FILTER_PAGE_SIZE = 20
export const FILTER_MAX_PAGE = 1000

export const filterSortSchema = z.enum([
  "newest",
  "price_asc",
  "price_desc",
  "featured",
])

export const pricingCurrencySchema = z
  .enum(["SYP", "USD"])
  .nullable()
  .optional()

export const productFilterInputSchema = z.object({
  q: z.string().trim().max(120).optional(),
  categorySlug: z.string().trim().max(200).optional(),
  brandSlug: z.string().trim().max(200).optional(),
  inStock: z.boolean().optional(),
  featured: z.boolean().optional(),
  onSale: z.boolean().optional(),
  sort: filterSortSchema.optional(),
  page: z.coerce.number().int().positive().max(FILTER_MAX_PAGE).optional(),
  pageSize: z.coerce.number().int().positive().max(60).optional(),
})

export const filterFacetCategorySchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string(),
  name_ar: z.string().nullable(),
  parent_id: z.string().nullable(),
  sort_order: z.coerce.number().int().nullable(),
})

export const filterFacetBrandSchema = z.object({
  id: z.string().min(1),
  slug: z.string().min(1),
  name: z.string(),
  name_ar: z.string().nullable(),
  sort_order: z.coerce.number().int(),
})

export const filterVariantRowSchema = z.object({
  id: z.string().min(1),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  sort_order: z.coerce.number().int(),
  is_active: z.boolean(),
  image_url: z.string().nullable(),
  pricing_currency: pricingCurrencySchema,
  stock_quantity: z.coerce.number().int(),
  track_inventory: z.boolean(),
})

export const filterReviewRowSchema = z.object({
  rating: z.coerce.number().finite().min(0).max(5),
})

export const filterProductRowSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  slug: z.string(),
  category_id: z.string().min(1),
  brand_id: z.string().min(1),
  price: z.coerce.number().finite().nonnegative(),
  compare_at_price: z.coerce.number().finite().nonnegative().nullable(),
  default_image_url: z.string().nullable(),
  pricing_currency: pricingCurrencySchema,
  stock_quantity: z.coerce.number().int(),
  track_inventory: z.boolean(),
  is_featured: z.boolean(),
  variants: z.array(filterVariantRowSchema).default([]),
  reviews: z.array(filterReviewRowSchema).default([]),
})

export const appliedFiltersSchema = z.object({
  q: z.string(),
  categorySlug: z.string(),
  brandSlug: z.string(),
  inStock: z.boolean(),
  featured: z.boolean(),
  onSale: z.boolean(),
  sort: filterSortSchema,
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
})

export const filterCatalogPageSchema = z.object({
  products: z.array(
    z.object({
      id: z.string().min(1),
      name: z.string(),
      slug: z.string(),
      categoryId: z.string().min(1),
      brandId: z.string().min(1),
      variantId: z.string().nullable(),
      priceInCents: z.number().finite().nonnegative(),
      compareAtPriceInCents: z.number().finite().nonnegative().nullable(),
      pricingCurrency: z.enum(["SYP", "USD"]),
      imageUrl: z.string().nullable(),
      imageAlt: z.string(),
      isFeatured: z.boolean(),
      inStock: z.boolean(),
      rating: z.number().finite().min(0).max(5),
      reviewCount: z.number().int().nonnegative(),
    })
  ),
  facets: z.object({
    categories: z.array(filterFacetCategorySchema),
    brands: z.array(filterFacetBrandSchema),
  }),
  applied: appliedFiltersSchema,
  hasNext: z.boolean(),
  page: z.number().int().positive(),
  pageSize: z.number().int().positive(),
})

export type FilterProductRow = z.infer<typeof filterProductRowSchema>