/**
 * @file lib/actions/store/get-all-brands/get-all-brands.ts
 * @role Retrieves active storefront brands ordered by sort_order with Next.js unstable_cache support.
 * @inputs None (no parameters).
 * @outputs Promise<GetAllBrandsResult>
 */
"use server"

import { unstable_cache } from "next/cache"
import { createPublicServerClient } from "@/lib/database/supabase/public"
import { CACHE_TAG } from "@/lib/config/app_config"
import type {
  GetAllBrandsResult,
  StoreBrandBase,
  StoreBrandsPayload,
} from "./types"

const getCachedBrands = unstable_cache(
  async (): Promise<StoreBrandsPayload> => {
    const supabase = await createPublicServerClient()

    const { data: rows, error } = await supabase
      .from("brands")
      .select("id, name, name_ar, slug, image_url, image_alt")
      .eq("is_active", true)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })

    if (error) throw new Error(error.message)

    const brands: StoreBrandBase[] = (rows ?? []).map((row) => ({
      id: row.id,
      name: row.name,
      name_ar: row.name_ar,
      slug: row.slug,
      image_url: row.image_url,
      image_alt: row.image_alt,
    }))

    return { brands }
  },
  ["brands-list"],
  {
    revalidate: 3600,
    tags: [CACHE_TAG.CATEGORIES],
  }
)

export async function getAllBrands(): Promise<GetAllBrandsResult> {
  try {
    const data = await getCachedBrands()

    return { success: true, data }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error"

    console.error("[getAllBrands] Database query failed", { message })

    return {
      success: false,
      error: "GET_BRANDS_ERROR",
      fieldErrors: { database: [message] },
    }
  }
}