/**
 * @file components/store/product-grid/load-more-products.tsx
 * @type Client Component
 * @description التمرير اللانهائي: تحمّل الصفحة الثانية وما بعدها، مع إعادة المحاولة عند الفشل.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { Loader2Icon, RotateCcwIcon } from "lucide-react"

import { getFilteredProducts } from "@/lib/actions/store/get-latest-products/get-latest-products"
import { Button } from "@/components/ui/button"
import { ProductCard } from "./product-card"
import { PRODUCTS_PAGE_SIZE, type SimpliProduct, type ViewMode } from "./types"

interface LoadMoreProductsProps {
  categoryId: string
  viewMode: ViewMode
  initialHasMore: boolean
}

export function LoadMoreProducts({
  categoryId,
  viewMode,
  initialHasMore,
}: LoadMoreProductsProps) {
  const tList = useTranslations("ProductsView.List")
  const tError = useTranslations("ProductsView.Error")

  const [products, setProducts] = React.useState<SimpliProduct[]>([])
  const [page, setPage] = React.useState(1)
  const [hasMore, setHasMore] = React.useState(initialHasMore)
  const [isLoading, setIsLoading] = React.useState(false)
  const [hasError, setHasError] = React.useState(false)

  const sentinelRef = React.useRef<HTMLDivElement>(null)
  const isLoadingRef = React.useRef(false) // يمنع الطلبات المتزامنة

  const loadMore = React.useCallback(async () => {
    if (isLoadingRef.current) return
    isLoadingRef.current = true
    setIsLoading(true)
    setHasError(false)

    try {
      const nextPage = page + 1
      const result = await getFilteredProducts({
        categoryId,
        limit: PRODUCTS_PAGE_SIZE,
        page: nextPage,
        activeOnly: true,
      })

      if (!result.success) {
        setHasError(true)
        return
      }

      setProducts((prev) => [...prev, ...result.data])
      setPage(nextPage)
      setHasMore(result.data.length === PRODUCTS_PAGE_SIZE)
    } catch (error) {
      console.error("Failed to load more products:", error)
      setHasError(true)
    } finally {
      isLoadingRef.current = false
      setIsLoading(false)
    }
  }, [categoryId, page])

  React.useEffect(() => {
    const sentinel = sentinelRef.current
    // التوقف عند الخطأ يمنع تكرار الطلب الفاشل بلا نهاية
    if (!sentinel || !hasMore || isLoading || hasError) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) loadMore()
      },
      { threshold: 0.1 }
    )

    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [loadMore, hasMore, isLoading, hasError])

  return (
    <>
      {products.map((product) => (
        <ProductCard key={product.id} product={product} viewMode={viewMode} />
      ))}

      <div
        ref={sentinelRef}
        className="col-span-full flex min-h-12.5 justify-center py-8"
      >
        {isLoading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2Icon className="size-5 animate-spin" />
            <span>{tList("LOADING")}</span>
          </div>
        )}

        {hasError && (
          <Button variant="outline" onClick={loadMore} className="gap-2">
            <RotateCcwIcon className="size-4" />
            <span>{tError("retry")}</span>
          </Button>
        )}

        {!hasMore && (
          <p className="text-xs text-muted-foreground">{tList("END")}</p>
        )}
      </div>
    </>
  )
}
