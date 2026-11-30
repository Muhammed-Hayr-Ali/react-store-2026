/**
 * @file lib/actions/store/get-all-categories/get-all-categories.ts
 * @role Retrieves active root categories alone and with nested active subcategories ordered by sort_order with Next.js unstable_cache support.
 * @inputs None (no parameters).
 * @outputs Promise<GetAllCategoriesResult>
 */
"use server"

import { unstable_cache } from "next/cache"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type {
  GetAllCategoriesResult,
  SimplifiedRootCategory,
  StoreCategoriesPayload,
  StoreCategoryBase,
  StoreSubcategory,
} from "./types"

/**
 * تُعرَّف مرة واحدة على مستوى الوحدة: تعريفها داخل الدالة كان يُنشئ غلافاً
 * جديداً في كل طلب بدل إعادة استخدام نفس مدخل الكاش.
 */
const getCachedCategories = unstable_cache(
  async (): Promise<StoreCategoriesPayload> => {
    const supabase = await createPublicServerClient()

    const { data: rows, error } = await supabase
      .from("categories")
      .select("id, parent_id, name, name_ar, slug, image_url, image_alt")
      .eq("is_active", true)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })

    if (error) throw new Error(error.message)

    const childrenMap = new Map<string, StoreSubcategory[]>()
    const rootCategories: StoreCategoryBase[] = []

    for (const row of rows ?? []) {
      if (row.parent_id) {
        const list = childrenMap.get(row.parent_id) ?? []
        list.push({
          id: row.id,
          parent_id: row.parent_id,
          name: row.name,
          name_ar: row.name_ar,
          slug: row.slug,
          image_url: row.image_url,
          image_alt: row.image_alt,
        })
        childrenMap.set(row.parent_id, list)
      } else {
        rootCategories.push({
          id: row.id,
          name: row.name,
          name_ar: row.name_ar,
          slug: row.slug,
          image_url: row.image_url,
          image_alt: row.image_alt,
        })
      }
    }

    const categoriesWithSubcategories: SimplifiedRootCategory[] =
      rootCategories.map((root) => ({
        ...root,
        subcategories: childrenMap.get(root.id) ?? [],
      }))

    return {
      rootCategories,
      categoriesWithSubcategories,
    }
  },
  ["categories-tree"],
  {
    revalidate: 3600,
    tags: [CACHE_TAG.CATEGORIES],
  }
)

export async function getAllCategories(): Promise<GetAllCategoriesResult> {
  try {
    const data = await getCachedCategories()

    return { success: true, data }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error"

    console.error("[getAllCategories] Database query failed", { message })

    return {
      success: false,
      error: "GET_STORE_CATEGORIES_ERROR",
      fieldErrors: { database: [message] },
    }
  }
}