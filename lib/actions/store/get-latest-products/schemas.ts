import { z } from "zod"

export const getLatestProductssSchema = z.object({
  limit: z.number().int().min(1).max(50).optional(),
  /**
   * يستثني المنتجات المميّزة من القائمة.
   * الافتراضي `false` حتى لا تختفي المنتجات المميّزة من "أحدث المنتجات"
   * دون طلب صريح من المستدعي.
   */
  excludeFeatured: z.boolean().optional(),
})

export type GetLatestProductssInput = z.infer<typeof getLatestProductssSchema>
