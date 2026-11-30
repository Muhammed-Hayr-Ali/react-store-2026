/**
 * @file lib/actions/categories/types.ts
 * @role TypeScript types and interfaces for Categories management. Fully synchronized with database schema and Zod validation schemas.
 * @inputs None (types/schemas/re-exports only).
 * @outputs Category, CategoriesSummary
 */
import { Tables } from "@/lib/database/supabase/database.types"

export type Category = Tables<"categories">

export interface CategoriesSummary {
  total: number
  active: number
  inactive: number
}
