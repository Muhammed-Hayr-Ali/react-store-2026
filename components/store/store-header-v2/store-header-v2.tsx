/**
 * @file components/store/store-header-v2/store-header-v2.tsx
 * @role Server Component يجلب تصنيفات المتجر ويمررها إلى الهيدر التجريبي ذي الصف الواحد.
 * @inputs None (no props).
 * @outputs Rendered JSX (<StoreHeaderV2Client />).
 */

import { getAllCategories } from "@/lib/actions/store"
import { StoreHeaderV2Client } from "./store-header-v2-client"

export async function StoreHeaderV2() {
  const result = await getAllCategories()
  const categories = result.success
    ? result.data
    : { rootCategories: [], categoriesWithSubcategories: [] }

  return (
    <StoreHeaderV2Client
      categoriesWithSubcategories={categories.categoriesWithSubcategories}
    />
  )
}