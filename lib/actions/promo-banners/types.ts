/**
 * @file lib/actions/promo-banners/types.ts
 * @role Implements PromoBanner, AdminPromoBannerSummary (promo-banners domain).
 * @inputs None (types/schemas/re-exports only).
 * @outputs PromoBanner, AdminPromoBannerSummary, CreatePromoBannerValues, UpdatePromoBannerValues
 */
import type { Tables } from "@/lib/database/supabase/database.types"
import type { z } from "zod"

import type {
  createPromoBannerSchema,
} from "./schemas"

export type PromoBanner = Tables<"promo_banners">

export type AdminPromoBannerSummary = Pick<
  PromoBanner,
  | "id"
  | "title"
  | "title_ar"
  | "subtitle"
  | "subtitle_ar"
  | "badge_text"
  | "badge_text_ar"
  | "cta_label"
  | "cta_label_ar"
  | "cta_href"
  | "image_url"
  | "image_alt"
  | "priority"
  | "is_active"
  | "starts_at"
  | "ends_at"
  | "created_at"
  | "updated_at"
>

export type CreatePromoBannerValues = z.output<typeof createPromoBannerSchema>
