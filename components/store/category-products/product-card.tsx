/**
 * @file components/store/category-products/product-card.tsx
 * @role بطاقة المنتج: الصورة والخصم والاسم والتقييم، مع السعر المحلي وزري المفضلة والسلة.
 * @inputs product, noImageText
 * @outputs Rendered JSX.
 */

import { StarIcon } from "lucide-react"
import { Link } from "@/i18n/navigation"
import { AddToCartButton } from "./add-to-cart-button"
import { ProductPrice } from "./product-price"
import type { CategoryProduct } from "./types"
import { WishlistButton } from "./wishlist-button"

interface ProductCardProps {
  product: CategoryProduct
  noImageText: string
}

export function ProductCard({ product, noImageText }: ProductCardProps) {
  const { priceInCents, compareAtPriceInCents } = product

  const discount = compareAtPriceInCents
    ? Math.round(
        ((compareAtPriceInCents - priceInCents) / compareAtPriceInCents) * 100
      )
    : 0

  return (
    <article className="group relative flex flex-col gap-2">
      <div className="relative aspect-square overflow-hidden rounded-xl bg-muted">
        {product.imageUrl ? (
          <img
            src={product.imageUrl}
            alt={product.imageAlt}
            loading="lazy"
            className="size-full object-contain transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex size-full items-center justify-center text-xs text-muted-foreground">
            {noImageText}
          </div>
        )}

        {discount > 0 && (
          <span
            dir="ltr"
            className="absolute inset-s-2 top-2 rounded-full bg-background/80 px-2 py-0.5 text-[10px] font-medium text-destructive backdrop-blur-md"
          >
            -{discount}%
          </span>
        )}
      </div>

      {/* z-10 لتبقى الأزرار فوق رابط البطاقة */}
      <div className="absolute inset-e-2 top-2 z-10">
        <WishlistButton productId={product.id} />
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 px-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary">
            {/* الرابط يغطي البطاقة كاملة، دون وضع الأزرار داخله */}
            <Link
              href={`/product/${product.slug}`}
              className="after:absolute after:inset-0"
            >
              {product.name}
            </Link>
          </h2>

          {product.reviewCount > 0 && (
            <span className="flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
              <StarIcon className="size-3 fill-amber-500 text-amber-500" />
              {product.rating.toFixed(1)} ({product.reviewCount})
            </span>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
         <ProductPrice
            priceInCents={priceInCents}
            compareAtPriceInCents={compareAtPriceInCents}
            pricingCurrency={
              (product as CategoryProduct & { pricing_currency?: unknown })
                .pricing_currency === "USD"
                ? "USD"
                : "SYP"
            }
          />
          <div className="relative z-10">
            <AddToCartButton
              productId={product.id}
              variantId={product.variantId}
            />
          </div>
        </div>
      </div>
    </article>
  )
}
