/**
 * @file components/store/category-products/add-to-cart-button.tsx
 * @role زر إضافة المنتج إلى السلة عبر CartProvider.
 * @inputs productId, variantId
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useLocale } from "next-intl"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { useCart } from "@/lib/context/cart-context"

interface AddToCartButtonProps {
  productId: string
  variantId: string
}

export function AddToCartButton({
  productId,
  variantId,
}: AddToCartButtonProps) {
  const isArabic = useLocale() === "ar"
  const { addItem } = useCart()
  // حالة محلية: isPending في الـ provider عامة وستشغّل كل الأزرار معاً
  const [isAdding, setIsAdding] = React.useState(false)

  // إشعارات النجاح والفشل يعرضها CartProvider، و addItem لا ترمي خطأ
  const handleClick = async () => {
    setIsAdding(true)
    await addItem({
      product_id: productId,
      variant_id: variantId,
      quantity: 1,
    })
    setIsAdding(false)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isAdding}
      aria-busy={isAdding}
      aria-label={isArabic ? "أضف إلى السلة" : "Add to cart"}
      className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-background shadow-xs transition-transform active:scale-95 disabled:opacity-70"
    >
      {isAdding ? (
        <Loader2Icon className="size-4 animate-spin" />
      ) : (
        <PlusIcon className="size-4" />
      )}
    </button>
  )
}
