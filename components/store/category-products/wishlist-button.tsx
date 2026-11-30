/**
 * @file components/store/category-products/wishlist-button.tsx
 * @role زر إضافة المنتج إلى المفضلة أو إزالته عبر WishlistProvider.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

"use client"

import { useLocale, useTranslations } from "next-intl"
import { HeartIcon } from "lucide-react"
import { toast } from "sonner"
import { useWishlist } from "@/lib/context/wishlist-context"

export function WishlistButton({ productId }: { productId: string }) {
  const t = useTranslations("Wishlist")
  const isArabic = useLocale() === "ar"
  const { isInWishlist, isWishlistPending, toggleWishlist } = useWishlist()

  const isActive = isInWishlist(productId)

  // الأيقونة تتغير فوراً، والـ provider يتراجع عند الفشل
  const handleClick = async () => {
    const result = await toggleWishlist(productId)
    if (result.success) return

    toast.error(
      t(
        result.error === "AUTH_REQUIRED"
          ? "AUTH_REQUIRED_TITLE"
          : "GENERAL_ERROR"
      )
    )
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isWishlistPending(productId)}
      aria-pressed={isActive}
      aria-label={isArabic ? "المفضلة" : "Wishlist"}
      className="flex size-8 items-center justify-center rounded-full bg-background/80 shadow-xs backdrop-blur-md transition-transform active:scale-95"
    >
      <HeartIcon
        className={
          isActive
            ? "size-4 fill-destructive text-destructive"
            : "size-4 text-muted-foreground"
        }
      />
    </button>
  )
}
