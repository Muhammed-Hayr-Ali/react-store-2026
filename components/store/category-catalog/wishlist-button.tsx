/**
 * @file components/store/category-catalog/wishlist-button.tsx
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */


"use client"

import { useTranslations } from "next-intl"
import { HeartIcon } from "lucide-react"
import { toast } from "sonner"
import { useWishlist } from "@/lib/context/wishlist-context"

export function WishlistButton({ productId }: { productId: string }) {
   const tActErr = useTranslations("ActionErrors")
  const { isInWishlist, isWishlistPending, toggleWishlist } = useWishlist()

  const isActive = isInWishlist(productId)

  const handleClick = async () => {
    const result = await toggleWishlist(productId)
    if (!result.success) {
      toast.error(tActErr(result.error ?? "UNEXPECTED_ERROR"))
    }
  }






  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isWishlistPending(productId)}
      aria-pressed={isActive}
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