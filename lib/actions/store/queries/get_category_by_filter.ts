/**
 * @file lib/actions/store/queries/get_category_by_filter.ts
 * @role تجلب تصنيفاً واحداً حسب id أو slug مع تخزين مؤقت عبر unstable_cache.
 * @inputs options: FilterOptions = {}
 * @outputs Promise<ApiResult<SimpliCategory | null>>
 */
"use server"

import { unstable_cache } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type { Tables } from "@/lib/database/supabase/database.types"

export type SimpliCategory = Pick<
  Tables<"categories">,
  "id" | "slug" | "name" | "name_ar" | "description" | "description_ar"
>

interface FilterOptions {
  categoryId?: string
  categorySlug?: string
}

// دالة الكاش الداخلية تستقبل بارامترات مفردة (Primitives) لضمان استقرار مفتاح الكاش وثباته
const getCachedCategoryByFilter = unstable_cache(
  async (
    categoryId?: string,
    categorySlug?: string
  ): Promise<SimpliCategory | null> => {
    const supabase = await createPublicServerClient()

    let query = supabase
      .from("categories")
      .select(
        `
        id,
        slug,
        name,
        name_ar,
        description,
        description_ar
      `
      )
      .eq("is_active", true)

    if (categoryId) {
      query = query.eq("id", categoryId)
    }

    if (categorySlug) {
      query = query.eq("slug", categorySlug)
    }

    const { data, error } = await query.maybeSingle()

    if (error) {
      throw new Error(error.message)
    }

    return data
  },

  ["category-by-filter-v2"],
  {
    revalidate: 3600,
    tags: [CACHE_TAG.CATEGORIES],
  }
)

export async function getCategoryByFilter(
  options: FilterOptions = {}
): Promise<ApiResult<SimpliCategory | null>> {
  const { categoryId, categorySlug } = options

  if (!categoryId && !categorySlug) {
    return {
      success: false,
      error: "MISSING_FILTER",
      fieldErrors: {
        database: ["You must provide either categoryId or categorySlug"],
      },
    }
  }

  try {
    const category = await getCachedCategoryByFilter(categoryId, categorySlug)

    return { success: true, data: category }
  } catch (error: unknown) {
    const errorMessage =
      error instanceof Error ? error.message : "Unknown database error"

    return {
      success: false,
      error: "GET_CATEGORY_ERROR",
      fieldErrors: { database: [errorMessage] },
    }
  }
}
