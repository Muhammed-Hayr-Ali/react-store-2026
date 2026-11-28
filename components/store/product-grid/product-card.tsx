/**
 * @file components/store/product-grid/product-card.tsx
 * @type مشترك (Server / Client)
 * @description بطاقة المنتج في وضعي الشبكة والقائمة: الصورة والخصم والاسم والتقييم والسعر والأزرار.
 */

import { StarIcon } from "lucide-react"
import { Link } from "@/i18n/navigation"
import { cn } from "@/lib/utils"
import { AddToCartButton } from "./add-to-cart-button"
import { HeartButton } from "./heart-button"
import { ProductPrice } from "./product-price"
import type { SimpliProduct, ViewMode } from "./types"

export type { SimpliProduct } from "./types"

interface ProductCardProps {
  product: SimpliProduct
  viewMode?: ViewMode
  showHeartButton?: boolean
  showCartButton?: boolean
}

export function ProductCard({
  product,
  viewMode = "grid",
  showHeartButton = false,
  showCartButton = true,
}: ProductCardProps) {
  const isList = viewMode === "list"
  const { price } = product

  const compareAtPrice =
    price !== null &&
    product.compareAtPrice != null &&
    product.compareAtPrice > price
      ? product.compareAtPrice
      : null

  const discount =
    price !== null && compareAtPrice !== null
      ? Math.round(((compareAtPrice - price) / compareAtPrice) * 100)
      : 0

  return (
    <article
      className={cn(
        "group/card relative flex overflow-hidden transition-all duration-300",
        isList
          ? "items-center gap-3 rounded-2xl bg-muted/50 p-2.5 hover:bg-muted/40"
          : "flex-col px-0.5 pb-1.5 hover:bg-muted/40"
      )}
    >
      {/* الصورة */}
      <div
        className={cn(
          "relative aspect-square overflow-hidden rounded-xl",
          isList ? "size-20 shrink-0 bg-background/50 sm:size-24" : "w-full bg-muted"
        )}
      >
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.imageAlt || product.name}
            loading="lazy"
            className="size-full object-cover object-center transition-transform duration-500 group-hover/card:scale-105"
          />
        ) : (
          <div className="flex h-full items-center justify-center text-[11px] text-muted-foreground">
            No image
          </div>
        )}

        {discount > 0 && (
          <span className="absolute inset-s-1.5 top-1.5 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-destructive backdrop-blur-md">
            -{discount}%
          </span>
        )}
      </div>

      {/* المحتوى */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col justify-between gap-2",
          isList ? "py-0.5" : "mt-2 px-1"
        )}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="line-clamp-1 text-xs font-semibold text-foreground transition-colors group-hover/card:text-primary sm:text-sm">
            {/* الرابط يغطي البطاقة كاملة عبر after */}
            <Link
              href={`/product/${product.slug}`}
              className="after:absolute after:inset-0"
            >
              {product.name}
            </Link>
          </h3>

          {product.reviewCount > 0 && (
            <div className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <StarIcon className="size-3 fill-amber-500 text-amber-500" />
              <span className="font-medium text-foreground">
                {product.rating.toFixed(1)}
              </span>
              {isList && <span>({product.reviewCount})</span>}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <ProductPrice price={price} compareAtPrice={compareAtPrice} />

          {/* z-10 لتبقى الأزرار فوق رابط البطاقة */}
          <div className="relative z-10 flex gap-2">
            {showHeartButton && <HeartButton productId={product.id} />}
            {showCartButton && (
              <AddToCartButton
                productId={product.id}
                price={price}
                variantId={product.variantId}
              />
            )}
          </div>
        </div>
      </div>
    </article>
  )
}
