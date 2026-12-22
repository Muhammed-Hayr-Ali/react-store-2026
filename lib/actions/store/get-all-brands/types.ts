/**
 * @file lib/actions/store/get-all-brands/types.ts
 * @role Type definitions for active storefront brands.
 * @inputs None (types/schemas/re-exports only).
 * @outputs StoreBrandBase, StoreBrandsPayload, StoreBrandsSuccess, StoreBrandsFailure, GetAllBrandsResult
 */
import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "../../types/utils"

type BrandRow = Database["public"]["Tables"]["brands"]["Row"]

export type StoreBrandBase = Pick<
  BrandRow,
  "id" | "name" | "name_ar" | "slug" | "image_url" | "image_alt"
>

export interface StoreBrandsPayload {
  brands: StoreBrandBase[]
}

export type StoreBrandsSuccess = Extract<
  ApiResult<StoreBrandsPayload>,
  { success: true }
>

export type StoreBrandsFailure = Extract<
  ApiResult<StoreBrandsPayload>,
  { success: false }
>

export type GetAllBrandsResult = StoreBrandsSuccess | StoreBrandsFailure