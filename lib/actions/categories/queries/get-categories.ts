/**
 * @file lib/actions/categories/queries/get-categories.ts
 * @role Retrieves categories in display order with optional management filters.
 * @inputs input: GetCategoriesInput = {}
 * @outputs Promise<ApiResult<Category[]>>
 */
"use server"

import type { ApiResult } from "@/lib/actions/types/utils"
import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { getCategoriesSchema, type GetCategoriesInput } from "../schemas"
import type { Category } from "../types"

const CATEGORIES_PAGE_SIZE = 500

export async function getCategories(
  input: GetCategoriesInput = {}
): Promise<ApiResult<Category[]>> {
  const validation = getCategoriesSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: "VALIDATION_ERROR",
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const { includeInactive, parentId } = validation.data

  const supabase = await createServerClient()

  const categories: Category[] = []
  for (let offset = 0; ; offset += CATEGORIES_PAGE_SIZE) {
    let query = supabase
      .from("categories")
      .select("*")
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })
      .order("id", { ascending: true })

    if (!includeInactive) {
      query = query.eq("is_active", true)
    }

    if (parentId === null) {
      query = query.is("parent_id", null)
    } else if (parentId) {
      query = query.eq("parent_id", parentId)
    }

    const { data, error } = await query.range(
      offset,
      offset + CATEGORIES_PAGE_SIZE - 1
    )
    if (error) {
      console.error("[get-categories] database query failed", {
        code: error.code,
        message: error.message,
      })

      return {
        success: false,
        error: "GET_CATEGORIES_ERROR",
      }
    }

    const page = data ?? []
    categories.push(...page)

    if (page.length < CATEGORIES_PAGE_SIZE) break
  }

  return { success: true, data: categories }
}
