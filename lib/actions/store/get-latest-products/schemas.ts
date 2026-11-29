import { z } from "zod"

export const getLatestProductssSchema = z.object({
  limit: z.number().int().min(1).max(50).optional(),
})

export type GetLatestProductssInput = z.infer<typeof getLatestProductssSchema>