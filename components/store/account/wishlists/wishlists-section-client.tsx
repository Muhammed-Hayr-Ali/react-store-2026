"use client"

/**
 * @file components/store/account/wishlists/wishlists-section-client.tsx
 * @role Client UI for customer saved wishlist products with product cards and empty state.
 * @inputs items: WishlistProductItem[]
 * @outputs Rendered JSX.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import { HeartIcon, PackageIcon } from "lucide-react"

import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { Button } from "@/components/ui/button"
import { WishlistProductCard } from "./wishlist-product-card"
import { WishlistProductItem } from "@/lib/actions/store/wishlist/types"

interface WishlistsSectionClientProps {
  items: WishlistProductItem[]
}

export function WishlistsSectionClient({ items }: WishlistsSectionClientProps) {
  const t = useTranslations("Wishlists")
  const [removedIds, setRemovedIds] = React.useState<Set<string>>(
    () => new Set()
  )

  const handleRemoved = (productId: string) => {
    setRemovedIds((prev) => {
      const next = new Set(prev)
      next.add(productId)
      return next
    })
  }

  const wishlistItems = React.useMemo(
    () =>
      items.filter((item) => item.product && !removedIds.has(item.product_id)),
    [items, removedIds]
  )

  const hasItems = wishlistItems.length > 0

  return (
    <div className="flex w-full flex-col gap-8 px-2 md:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-5">
        <div className="space-y-2">
          <h1 className="text-lg font-bold tracking-tight text-foreground">
            {t("TITLE")}
          </h1>
          <p className="text-xs text-muted-foreground">{t("SUBTITLE")}</p>
        </div>

        {hasItems && (
          <Button
            variant="outline"
            type="button"
            size="sm"
            className="h-9 w-fit px-4 text-xs font-medium"
            asChild
          >
            <Link href={APP_ROUTES.HOME}>
              <PackageIcon className="size-3.5" />
              <span>{t("BROWSE_PRODUCTS")}</span>
            </Link>
          </Button>
        )}
      </div>

      {!hasItems ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/20 px-6 py-16 text-center">
          <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <HeartIcon className="size-5" />
          </div>
          <h2 className="mt-3.5 text-sm font-semibold text-foreground">
            {t("EMPTY_TITLE")}
          </h2>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {t("EMPTY_DESCRIPTION")}
          </p>
          <div className="mt-5">
            <Button
              type="button"
              size="sm"
              className="h-9 w-fit px-4 text-xs font-medium shadow-xs"
              asChild
            >
              <Link href={APP_ROUTES.HOME}>
                <PackageIcon className="size-3.5" />
                <span>{t("BROWSE_PRODUCTS")}</span>
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
          {wishlistItems.map((item) => (
            <WishlistProductCard
              key={item.id}
              item={item}
              onRemoved={handleRemoved}
            />
          ))}
        </div>
      )}
    </div>
  )
}