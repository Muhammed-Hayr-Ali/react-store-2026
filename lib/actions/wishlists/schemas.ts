/**
 * @file lib/actions/wishlists/schemas.ts
 * @role Zod validation schemas for wishlist inputs.
 * @inputs None (types/schemas/re-exports only).
 * @outputs wishlistSchema, WishlistInput
 */
import { z } from "zod"

export const wishlistSchema = z.object({
  product_id: z.string().uuid({ message: "INVALID_PRODUCT_ID" }),
})

export type WishlistInput = z.infer<typeof wishlistSchema>