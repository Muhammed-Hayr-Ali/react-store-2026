/**
 * @file lib/actions/store/storefront-products/schemas.ts
 * @role Input validation for the storefront product listings and search.
 * @inputs None (types/schemas/re-exports only).
 * @outputs STOREFRONT_MAX_PAGE_SIZE, STOREFRONT_DEFAULT_PAGE_SIZE, STOREFRONT_MAX_QUERY_LENGTH, productSortSchema, storefrontProductsSchema, searchProductsSchema, ProductSort, StorefrontPr...
 */
import { z } from "zod"

/** حد أعلى صلب لعدد المنتجات في الصفحة الواحدة */
export const STOREFRONT_MAX_PAGE_SIZE = 48
export const STOREFRONT_DEFAULT_PAGE_SIZE = 12
/** حد أعلى لطول نص البحث قبل التنقية */
export const STOREFRONT_MAX_QUERY_LENGTH = 100

export const productSortSchema = z.enum(["newest", "price_asc", "price_desc"])

export type ProductSort = z.infer<typeof productSortSchema>

export const storefrontProductsSchema = z.object({
  page: z.number().int().min(1).max(1000).default(1),
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(STOREFRONT_MAX_PAGE_SIZE)
    .default(STOREFRONT_DEFAULT_PAGE_SIZE),
  search: z
    .string()
    .trim()
    .max(STOREFRONT_MAX_QUERY_LENGTH)
    .optional()
    .nullable(),
  featuredOnly: z.boolean().optional(),
  onSaleOnly: z.boolean().optional(),
  sort: productSortSchema.default("newest"),
})

export type StorefrontProductsInput = z.input<typeof storefrontProductsSchema>
export type StorefrontProductsParams = z.output<typeof storefrontProductsSchema>

export const searchProductsSchema = z.object({
  // لا نفرض min(1): استعلام من مسافات فقط يجب أن يعيد "لا نتائج" بدل خطأ
  query: z.string().trim().max(STOREFRONT_MAX_QUERY_LENGTH),
  page: z.number().int().min(1).max(1000).default(1),
  pageSize: z
    .number()
    .int()
    .min(1)
    .max(STOREFRONT_MAX_PAGE_SIZE)
    .default(STOREFRONT_DEFAULT_PAGE_SIZE),
})

export type SearchProductsInput = z.input<typeof searchProductsSchema>
