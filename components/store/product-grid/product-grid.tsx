/**
 * @file components/store/product-grid/product-grid.tsx
 * @type مشترك (Server / Client)
 * @description تعرض المنتجات بتخطيط الشبكة أو القائمة، مع إمكانية إضافة عناصر بعدها.
 */

import type * as React from "react"
import { cn } from "@/lib/utils"
import { ProductCard } from "./product-card"
import type { SimpliProduct, ViewMode } from "./types"

interface ProductGridProps {
  products: SimpliProduct[]
  viewMode: ViewMode
  showHeartButton?: boolean
  showCartButton?: boolean
  className?: string
  children?: React.ReactNode
}

export function ProductGrid({
  products,
  viewMode,
  showHeartButton,
  showCartButton,
  className,
  children,
}: ProductGridProps) {
  return (
    <div
      className={cn(
        viewMode === "grid"
          ? "grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-6 lg:grid-cols-4"
          : "grid grid-cols-1 gap-3 sm:grid-cols-2",
        className
      )}
    >
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          viewMode={viewMode}
          showHeartButton={showHeartButton}
          showCartButton={showCartButton}
        />
      ))}
      {children}
    </div>
  )
}
