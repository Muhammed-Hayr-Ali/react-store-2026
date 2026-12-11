/**
 * @file lib/actions/wishlists/schemas.ts
 * @role Zod validation schemas and input types for wishlist mutations.
 */
import { z } from "zod"

export const wishlistSchema = z.object({
  product_id: z.string().uuid({ message: "Invalid product ID" }),
})

export type WishlistInput = z.infer<typeof wishlistSchema>