/**
 * @file components/store/store-header/store-header.tsx
 * @role Server Component يجلب التصنيفات ويمررها إلى الجزء التفاعلي من الهيدر.
 */

import { getAllCategories } from "@/lib/actions/store"
import { StoreHeaderClient } from "./store-header-client"

export async function StoreHeader() {
  const result = await getAllCategories()
  const categories = result.success
    ? result.data
    : { rootCategories: [], categoriesWithSubcategories: [] }

  return (
    <StoreHeaderClient
      rootCategories={categories.rootCategories}
      categoriesWithSubcategories={categories.categoriesWithSubcategories}
    />
  )
}