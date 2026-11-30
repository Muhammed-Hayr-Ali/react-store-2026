/**
 * @file lib/actions/store/get-featured-products/schemas.ts
 * @role Implements getFeaturedProductsSchema, GetFeaturedProductsInput (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs getFeaturedProductsSchema, GetFeaturedProductsInput
 */
import { z } from "zod"

export const getFeaturedProductsSchema = z.object({
  limit: z.number().int().min(1).max(50).optional(),
})

export type GetFeaturedProductsInput = z.infer<typeof getFeaturedProductsSchema>