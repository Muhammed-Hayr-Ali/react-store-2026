/**
 * @file lib/actions/cart/schemas.ts
 * @role Zod validation schemas for cart actions.
 * @inputs None (types/schemas/re-exports only).
 * @outputs addToCartSchema, AddToCartInput
 */
import { z } from "zod"

export const addToCartSchema = z.object({
  product_id: z.string().uuid(),
  variant_id: z.string().uuid().nullable().optional(),
  quantity: z.number().int().positive().default(1),
})



export type AddToCartInput = z.infer<typeof addToCartSchema>