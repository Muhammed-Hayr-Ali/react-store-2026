/**
 * @file components/store/product-grid/add-to-cart-button.tsx
 * @type Client Component
 * @description زر إضافة المنتج إلى السلة مع مؤشر التحميل.
 */

"use client"

import * as React from "react"
import { Loader2Icon, PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useCart } from "@/lib/context/cart-context"

interface AddToCartButtonProps {
  productId: string
  price: number | null
  variantId: string | null
}

export function AddToCartButton({
  productId,
  price,
  variantId,
}: AddToCartButtonProps) {
  const { addItem } = useCart()
  const [isLoading, setIsLoading] = React.useState(false)

  const handleClick = async () => {
    if (price === null || !variantId) return

    setIsLoading(true)
    try {
      await addItem({
        product_id: productId,
        variant_id: variantId,
        quantity: 1,
      })
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <Button
      type="button"
      size="icon-xs"
      className="relative rounded-full bg-foreground shadow-xs transition-transform active:scale-95"
      aria-label="Add to cart"
      disabled={isLoading || price === null || !variantId}
      onClick={handleClick}
    >
      {isLoading && (
        <Loader2Icon className="absolute size-6 animate-spin stroke-1 text-primary" />
      )}
      <PlusIcon />
    </Button>
  )
}
