/**
 * @file lib/actions/brands/types.ts
 * @role TypeScript types and interfaces for Brands entity.
 * @inputs None (types/schemas/re-exports only).
 * @outputs BrandRecord, BrandsSummary
 */
import { Tables } from "@/lib/database/supabase/database.types"

 
export type BrandRecord = Tables<"brands">

export interface BrandsSummary {
  total: number
  active: number
  inactive: number
}
