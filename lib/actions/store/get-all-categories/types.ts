/**
 * @file lib/actions/store/get-all-categories/types.ts
 * @description Type definitions for storefront root categories and nested subcategories.
 */

import type { Database } from "@/lib/database/supabase/database.types"
import type { ApiResult } from "../../types/utils"

type CategoryRow = Database["public"]["Tables"]["categories"]["Row"]

export type StoreCategoryBase = Pick<
  CategoryRow,
  "id" | "name" | "name_ar" | "slug" | "image_url" | "image_alt"
>

export interface StoreSubcategory extends StoreCategoryBase {
  parent_id: string
}

export interface SimplifiedRootCategory extends StoreCategoryBase {
  subcategories: StoreSubcategory[]
}

export interface StoreCategoriesPayload {
  rootCategories: StoreCategoryBase[]
  categoriesWithSubcategories: SimplifiedRootCategory[]
}

export type StoreCategoriesSuccess = Extract<
  ApiResult<StoreCategoriesPayload>,
  { success: true }
>

export type StoreCategoriesFailure = Extract<
  ApiResult<StoreCategoriesPayload>,
  { success: false }
>

export type GetAllCategoriesResult =
  | StoreCategoriesSuccess
  | StoreCategoriesFailure