/**
 * @file lib/actions/categories/queries/get-categories-page-data.ts
 * @role Loads category rows and page-specific assets for the categories page.
 * @inputs None (no parameters).
 * @outputs Promise< ApiResult<CategoriesPageData> >
 */
import { readdir } from "node:fs/promises"
import path from "node:path"
import { headers } from "next/headers"

import type { ApiResult } from "@/lib/actions/types/utils"
import { getCategories } from "./get-categories"
import type { Category } from "../types"

export interface CategoriesPageData {
  categories: Category[]
  categoryImages: string[]
  isMobile: boolean
}

export async function getCategoriesPageData(): Promise<
  ApiResult<CategoriesPageData>
> {
  const result = await getCategories({ includeInactive: true })
  if (!result.success) {
    return {
      success: false,
      error: result.error,
      fieldErrors: result.fieldErrors,
    }
  }

  const categories = result.data

  const categoryImageDirectory = path.join(
    process.cwd(),
    "public",
    "site-assets",
    "categories"
  )

  let categoryImages: string[] = []
  try {
    const entries = await readdir(categoryImageDirectory, {
      withFileTypes: true,
    })
    categoryImages = entries
      .filter(
        (entry) =>
          entry.isFile() && /\.(avif|gif|jpe?g|png|webp|svg)$/i.test(entry.name)
      )
      .map((entry) => entry.name)
      .sort((left, right) => left.localeCompare(right))
  } catch {
    categoryImages = []
  }

  const headersList = await headers()
  const userAgent = headersList.get("user-agent") || ""
  const isMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      userAgent
    )

  return {
    success: true,
    data: {
      categories,
      categoryImages,
      isMobile,
    },
  }
}
