/**
 * @file components/store/category-products/category-products.tsx
 * @description Server component: fetches and renders the first page of category products.
 */

import { getFilteredProducts } from "@/lib/actions/store/queries/get_filtered_products"
import { cn } from "@/lib/utils"
import { LoadMoreProducts } from "./load-more-products"
import { PRODUCTS_PAGE_SIZE } from "./products-pagination"

interface CategoryProductsProps {
  categoryId: string
  viewMode: "grid" | "list"
  name?: string
  description?: string
}

export default async function CategoryProducts({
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

  // حالتا الخطأ والقائمة الفارغة: نعيد استخدام الواجهات الموجودة في ProductGrid
  if (!result.success || result.data.length === 0) {
    return (
      <ProductGrid
        viewMode={viewMode}
        initialProducts={[]}
        hasError={!result.success}
      />
    )
  }

  const products = result.data

  return (
    <section>
      <h2 className="text-lg font-semibold tracking-tight text-foreground sm:text-xl">
        {name}
      </h2>
      <p>{description}</p>

      <div
        className={cn(
          viewMode === "grid"
            ? "grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4"
            : "grid grid-cols-1 gap-3 sm:grid-cols-2"
        )}
      >
        {/* الصفحة الأولى */}
        {products.map((product) => (
          <ProductCard key={product.id} product={product} viewMode={viewMode} />
        ))}

        {/* الصفحات التالية */}
        <LoadMoreProducts
          // إعادة ضبط الحالة عند تغيّر التصنيف
          key={categoryId}
          categoryId={categoryId}
          viewMode={viewMode}
          initialHasMore={products.length === PRODUCTS_PAGE_SIZE}
        />
      </div>
    </section>
  )
}
