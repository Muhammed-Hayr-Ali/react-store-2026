/**
 * @file components/store/product-grid/heart-button.tsx
 * @type Client Component
 * @description زر إزالة المنتج من المفضلة مع رسائل الخطأ.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { HeartIcon, LoaderCircleIcon } from "lucide-react"
import { toast } from "sonner"
import { useWishlist } from "@/lib/context/wishlist-context"

export function HeartButton({ productId }: { productId: string }) {
  const t = useTranslations("Wishlist")
  const { toggleWishlist } = useWishlist()
  const [isRemoving, setIsRemoving] = React.useState(false)

  const handleClick = async () => {
    setIsRemoving(true)
    try {
      const result = await toggleWishlist(productId)
      if (!result.success) {
        toast(
          result.error === "AUTH_REQUIRED"
            ? t("AUTH_REQUIRED_TITLE")
            : t("GENERAL_ERROR")
        )
      }
    } finally {
      setIsRemoving(false)
    }
  }

  return (
    <button
      type="button"
      disabled={isRemoving}
      onClick={handleClick}
      className="group flex size-7 items-center justify-center rounded-full bg-background/80 text-destructive shadow-xs backdrop-blur-md transition-colors hover:bg-destructive hover:text-white"
      aria-label={t("REMOVE_FROM_WISHLIST")}
    >
      {isRemoving ? (
        <LoaderCircleIcon className="size-3.5 animate-spin group-hover:text-white" />
      ) : (
        <HeartIcon className="size-3.5 fill-destructive group-hover:fill-white group-hover:text-white" />
      )}
    </button>
  )
}
