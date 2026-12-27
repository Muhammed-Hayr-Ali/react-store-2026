/**
 * @file lib/actions/store/get-featured-products/schemas.ts
 * @role Implements getFeaturedProductsSchema, GetFeaturedProductsInput (store domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs getFeaturedProductsSchema, GetFeaturedProductsInput
 */
import { z } from "zod"

export const getAllProductsSchema = z.object({
})

export type GetAllProductsInput = z.infer<typeof getAllProductsSchema>