import { z } from "zod"

export const getFeaturedProductsSchema = z.object({
  limit: z.number().int().min(1).max(50).optional(),
})

export type GetFeaturedProductsInput = z.infer<typeof getFeaturedProductsSchema>