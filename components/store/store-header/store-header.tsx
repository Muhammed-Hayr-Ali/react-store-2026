/**
 * @file components/store/store-header/store-header.tsx
 * @role Server Component يجلب التصنيفات ويمررها إلى الجزء التفاعلي من الهيدر.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

import { getAllCategories } from "@/lib/actions/store"
import { StoreHeaderClient } from "./store-header-client"

export async function StoreHeader() {
  const result = await getAllCategories()
  const categories = result.success
    ? result.data
    : { rootCategories: [], categoriesWithSubcategories: [] }

  // لا نُرجع null عند غياب التصنيفات: بقية الهيدر يجب أن تبقى ظاهرة
  return (
    <StoreHeaderClient
      rootCategories={categories.rootCategories}
      categoriesWithSubcategories={categories.categoriesWithSubcategories}
    />
  )
}