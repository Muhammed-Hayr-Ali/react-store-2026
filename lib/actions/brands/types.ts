/**
 * @file lib/actions/brands/types.ts
 * @role TypeScript types and interfaces for Brands entity.
 * @inputs None (types/schemas/re-exports only).
 * @outputs BrandRecord, BrandInsert, BrandUpdate, BrandsSummary
 */
import type {
  Tables,
  TablesInsert,
  TablesUpdate,
} from "@/lib/database/supabase/database.types"

export type BrandRecord = Tables<"brands">
export type BrandInsert = TablesInsert<"brands">
export type BrandUpdate = TablesUpdate<"brands">

export interface BrandsSummary {
  total: number
  active: number
  inactive: number
}