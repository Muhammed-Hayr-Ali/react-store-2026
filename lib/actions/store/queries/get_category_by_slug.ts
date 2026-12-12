/**
 * @file lib/actions/store/queries/get_category_by_slug.ts
 * @role تجلب تصنيفاً مفعّلاً حسب slug مع تخزين مؤقت.
 * @inputs slug: string
 * @outputs Promise<ApiResult<CategoryDetails | null>>
 */
"use server"

import { cache } from "react"
import { unstable_cache } from "next/cache"
import type { ApiResult } from "@/lib/actions/types/utils"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"

const REVALIDATE_SECONDS = 300

export type CategoryDetails = {
  id: string
  name: string
  name_ar: string | null
  description: string | null
  description_ar: string | null
}

const fetchCategory = unstable_cache(
  async (slug: string): Promise<CategoryDetails | null> => {
    const supabase = await createPublicServerClient()

    const { data, error } = await supabase
      .from("categories")
      .select("id, name, name_ar, description, description_ar")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle()

    if (error) throw new Error(error.message)
    return data
  },
  ["categories-root-by-slug"],
  { revalidate: REVALIDATE_SECONDS, tags: [CACHE_TAG.CATEGORIES] }
)

// cache: تمنع تكرار الطلب بين الميتا داتا والمكوّن في نفس الزيارة
const fetchCategoryOnce = cache((slug: string) => fetchCategory(slug))

export async function getCategoryBySlug(
  slug: string
): Promise<ApiResult<CategoryDetails | null>> {
  try {
    return { success: true, data: await fetchCategoryOnce(slug) }
  } catch (error: unknown) {
    console.error("getCategoryBySlug:", error)
    return {
      success: false,
      error: "GET_CATEGORY_ERROR",
      fieldErrors: { database: ["Could not load the category"] },
    }
  }
}
