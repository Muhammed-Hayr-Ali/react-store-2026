/**
 * @file components/store/category-catalog/product-card.tsx
 * @role بطاقة المنتج: الصورة والخصم والاسم والتقييم، مع السعر المحلي وزري المفضلة والسلة.
 */

import { StarIcon } from "lucide-react"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { CartIcon } from "@/components/shared/icons"
import { QuickShopPicker } from "@/components/shared/quick-shop-picker"
import { ProductPrice } from "./product-price"
import type { CategoryProduct } from "./types"
import { WishlistButton } from "./wishlist-button"

interface ProductCardProps {
  product: CategoryProduct
  noImageText: string
}

export function ProductCard({ product, noImageText }: ProductCardProps) {
  const t = useTranslations("LatestProducts")
  const { priceInCents, compareAtPriceInCents, pricingCurrency } = product

  const stockQuantity = product.stockQuantity ?? 1
  const trackInventory = product.trackInventory ?? false
  const inStock = !trackInventory || stockQuantity > 0

  const discount = compareAtPriceInCents
    ? Math.round(
        ((compareAtPriceInCents - priceInCents) / compareAtPriceInCents) * 100
      )
    : 0

  const price = priceInCents / 100
  const compareAtPrice = compareAtPriceInCents
    ? compareAtPriceInCents / 100
    : null
  const currency = pricingCurrency ?? "SYP"

  const cartButton = (
    <Button
      type="button"
      size="icon"
      variant={inStock ? "secondary" : "destructive"}
      disabled={!inStock}
      aria-label={t("ADD_TO_CART_ARIA", { name: product.name })}
      className={cn("group-hover:bg-primary/10 active:scale-95")}
    >
      <CartIcon className="size-5 text-foreground transition-colors group-hover:text-primary" />
    </Button>
  )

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
      <div className="absolute inset-s-2 top-2 z-10">
        <WishlistButton productId={product.id} />
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2 px-1">
        <div className="flex items-center justify-between gap-2">
          <h2 className="line-clamp-1 text-sm font-semibold text-foreground group-hover:text-primary">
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
            pricingCurrency={pricingCurrency}
          />

          <div className="relative z-20 shrink-0">
            {inStock ? (
              <QuickShopPicker
                productId={product.id}
                name={product.name}
                imageUrl={product.imageUrl}
                price={price}
                compareAtPrice={compareAtPrice}
                stockQuantity={stockQuantity}
                trackInventory={trackInventory}
                pricingCurrency={currency}
                variants={
                  product.variantId
                    ? [
                        {
                          id: product.variantId,
                          price,
                          compare_at_price: compareAtPrice,
                          stock_quantity: stockQuantity,
                          track_inventory: trackInventory,
                          image_url: product.imageUrl,
                          pricing_currency: currency,
                        },
                      ]
                    : []
                }
              >
                {cartButton}
              </QuickShopPicker>
            ) : (
              cartButton
            )}
          </div>
        </div>
      </div>
    </article>
  )
}