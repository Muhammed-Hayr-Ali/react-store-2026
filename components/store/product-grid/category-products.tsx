/**
 * @file components/store/product-grid/category-products.tsx
 * @type Server Component
 * @description تجلب الصفحة الأولى من المنتجات، وتعرض العنوان والوصف والشبكة أو حالتي الخطأ والفراغ.
 */

import { getFilteredProducts } from "@/lib/actions/store/get-latest-products/get-latest-products"
import { LoadMoreProducts } from "./load-more-products"
import { ProductGrid } from "./product-grid"
import { EmptyList, ErrorList } from "./product-states"
import { PRODUCTS_PAGE_SIZE, type ViewMode } from "./types"
import { ViewModeButton } from "./view-mode-button"

interface CategoryProductsProps {
  categoryId: string
  viewMode: ViewMode
  name: string
  description: string
}

export async function CategoryProducts({
  categoryId,
  viewMode,
  name,
  description,
}: CategoryProductsProps) {
  const result = await getFilteredProducts({
    categoryId,
    limit: PRODUCTS_PAGE_SIZE,
    page: 1,
    activeOnly: true,
  })

  if (!result.success) return <ErrorList />
  if (result.data.length === 0) return <EmptyList />

  return (
    <section className="space-y-4">
      <header className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
            {name}
          </h1>
          <p className="text-sm text-muted-foreground">{description}</p>
        </div>
        <ViewModeButton value={viewMode} />
      </header>

      <ProductGrid products={result.data} viewMode={viewMode}>
        <LoadMoreProducts
          key={categoryId}
          categoryId={categoryId}
          viewMode={viewMode}
          initialHasMore={result.data.length === PRODUCTS_PAGE_SIZE}
        />
      </ProductGrid>
    </section>
  )
}
