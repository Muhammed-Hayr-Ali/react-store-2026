"use client"

/**
 * @file components/store/home/latest-products/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع لأحدث المنتجات (BottomSheet على الجوال وPopover على الشاشات الأكبر).
 */

import * as React from "react"
import { createPortal } from "react-dom"
import { Loader2Icon, MinusIcon, PlusIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useCart } from "@/lib/context/cart-context"
import { Button } from "@/components/ui/button"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import type {
  LatestProductsItem,
  LatestProductsVariant,
} from "@/lib/actions/store/get-latest-products/types"

interface QuickShopPickerProps {
  productId: string
  productName: string
  product: LatestProductsItem
  isRtl: boolean
  formatPrice: (value: number) => string
  children: React.ReactElement
}

const MAX_UNTRACKED_QUANTITY = 99

type StockInfo = Pick<
  LatestProductsVariant,
  "track_inventory" | "stock_quantity"
>

const isOut = (item: StockInfo) =>
  item.track_inventory && item.stock_quantity <= 0

const getMaxQuantity = (item: StockInfo) =>
  item.track_inventory
    ? Math.max(1, item.stock_quantity)
    : MAX_UNTRACKED_QUANTITY

function useIsMobile(breakpoint = 768) {
  const query = `(max-width: ${breakpoint - 1}px)`

  const subscribe = React.useCallback(
    (onChange: () => void) => {
      const mq = window.matchMedia(query)
      mq.addEventListener("change", onChange)
      return () => mq.removeEventListener("change", onChange)
    },
    [query]
  )

  return React.useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false
  )
}

function getVariantLabel(
  variant: LatestProductsVariant,
  index: number,
  isRtl: boolean
): string {
  if (variant.name?.trim()) return variant.name.trim()
  const { attributes } = variant
  if (
    attributes &&
    typeof attributes === "object" &&
    !Array.isArray(attributes)
  ) {
    const values = Object.values(attributes).filter(
      (value) => value !== null && value !== undefined && value !== ""
    )
    if (values.length > 0) return values.join(" / ")
  }
  if (variant.sku?.trim()) return variant.sku.trim()
  return isRtl ? `الخيار ${index + 1}` : `Option ${index + 1}`
}

function getInitialVariantId(variants: LatestProductsVariant[]): string {
  return variants.find((v) => !isOut(v))?.id ?? variants[0]?.id ?? ""
}

export function QuickShopPicker({
  productId,
  productName,
  product,
  isRtl,
  formatPrice,
  children,
}: QuickShopPickerProps) {
  const isMobile = useIsMobile()
  const { addItem, isPending } = useCart()
  const [open, setOpen] = React.useState(false)

  const variants = product.product_variants
  const isSimple = variants.length === 0

  const defaultId = React.useMemo(
    () => getInitialVariantId(variants),
    [variants]
  )

  const [trackedProductId, setTrackedProductId] = React.useState(productId)
  const [selectedId, setSelectedId] = React.useState<string>(defaultId)
  const [quantity, setQuantity] = React.useState<number>(1)

  if (trackedProductId !== productId) {
    setTrackedProductId(productId)
    setSelectedId(defaultId)
    setQuantity(1)
  }

  const activeId = variants.some((v) => v.id === selectedId)
    ? selectedId
    : defaultId
  const selectedVariant = variants.find((v) => v.id === activeId)

  const sellable = selectedVariant ?? product
  const isOutOfStock = isOut(sellable)
  const maxStock = getMaxQuantity(sellable)
  const safeQuantity = Math.min(quantity, maxStock)

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (!nextOpen) setQuantity(1)
  }

  const handleSelectVariant = (variant: LatestProductsVariant) => {
    setSelectedId(variant.id)
    setQuantity((prev) => Math.min(prev, getMaxQuantity(variant)))
  }

  const handleAdd = async () => {
    if (isOutOfStock || isPending) return
    const result = await addItem({
      product_id: productId,
      ...(selectedVariant ? { variant_id: selectedVariant.id } : {}),
      quantity: safeQuantity,
    })
    if (result.success) handleOpenChange(false)
  }

  const pickerBody = (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-5">
      {isSimple ? (
        <div className="flex items-center gap-4">
          {product.default_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.default_image_url}
              alt={productName}
              loading="lazy"
              decoding="async"
              className="size-16 shrink-0 rounded-2xl bg-muted/60 object-contain p-1"
            />
          )}
          <p className="text-lg font-semibold text-foreground tabular-nums">
            <bdi>{formatPrice(product.price)}</bdi>
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {variants.map((variant, idx) => {
            const out = isOut(variant)
            const selected = variant.id === selectedVariant?.id
            const thumb = variant.image_url || product.default_image_url
            const label = getVariantLabel(variant, idx, isRtl)

            return (
              <button
                key={variant.id}
                type="button"
                disabled={out}
                onClick={() => handleSelectVariant(variant)}
                aria-pressed={selected}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border p-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring motion-reduce:transition-none",
                  selected && !out
                    ? "border-primary ring-1 ring-primary"
                    : "border-border hover:border-foreground/30",
                  out && "cursor-not-allowed opacity-40"
                )}
              >
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={`${productName} — ${label}`}
                    loading="lazy"
                    decoding="async"
                    className="size-12 shrink-0 rounded-xl bg-muted/60 object-contain p-1"
                  />
                )}

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-foreground">
                    {label}
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-foreground">
                    {out
                      ? isRtl
                        ? "نفدت الكمية"
                        : "Out of stock"
                      : variant.track_inventory
                        ? isRtl
                          ? `متوفر: ${variant.stock_quantity}`
                          : `${variant.stock_quantity} left`
                        : isRtl
                          ? "متوفر"
                          : "In stock"}
                  </span>
                </span>

                <bdi className="shrink-0 text-sm text-foreground tabular-nums">
                  {formatPrice(variant.price)}
                </bdi>
              </button>
            )
          })}
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="inline-flex h-11 shrink-0 items-center rounded-full bg-muted px-1">
          <button
            type="button"
            disabled={isOutOfStock || safeQuantity <= 1 || isPending}
            onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
            aria-label={isRtl ? "تقليل الكمية" : "Decrease quantity"}
            className="flex size-9 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
          >
            <MinusIcon aria-hidden="true" className="size-3.5" />
          </button>

          <span className="min-w-8 text-center text-sm font-medium tabular-nums">
            {safeQuantity}
          </span>

          <button
            type="button"
            disabled={isOutOfStock || safeQuantity >= maxStock || isPending}
            onClick={() => setQuantity(Math.min(maxStock, safeQuantity + 1))}
            aria-label={isRtl ? "زيادة الكمية" : "Increase quantity"}
            className="flex size-9 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-30"
          >
            <PlusIcon aria-hidden="true" className="size-3.5" />
          </button>
        </div>

        <Button
          type="button"
          disabled={isOutOfStock || isPending}
          onClick={handleAdd}
          className="h-11 flex-1 rounded-full px-5 text-sm font-medium"
        >
          {isPending && (
            <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
          )}
          <span>
            {isOutOfStock
              ? isRtl
                ? "غير متوفر"
                : "Unavailable"
              : isRtl
                ? "إضافة إلى السلة"
                : "Add to cart"}
          </span>
        </Button>
      </div>
    </div>
  )

  const heading = isSimple
    ? isRtl
      ? "حدد الكمية"
      : "Choose quantity"
    : isRtl
      ? "اختر الخيار المناسب"
      : "Select an option"

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{children}</BottomSheetTrigger>
        {createPortal(
          <BottomSheetContent ariaLabel={productName}>
            <BottomSheetHeader>
              <h3
                dir="auto"
                className="line-clamp-1 text-lg font-semibold text-foreground"
              >
                {productName}
              </h3>
              <p className="text-sm text-muted-foreground">{heading}</p>
            </BottomSheetHeader>
            <BottomSheetBody>{pickerBody}</BottomSheetBody>
            <BottomSheetFooter className="pt-0" />
          </BottomSheetContent>,
          document.body
        )}
      </BottomSheet>
    )
  }

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>{children}</PopoverTrigger>
      <PopoverContent
        align={isRtl ? "start" : "end"}
        side="top"
        sideOffset={10}
        collisionPadding={12}
        aria-label={productName}
        className="max-h-(--radix-popover-content-available-height) w-96 gap-0 overflow-y-auto rounded-3xl border-border/50 bg-background/90 p-5 shadow-2xl backdrop-blur-2xl"
      >
        <div className="mb-4">
          <h3
            dir="auto"
            className="line-clamp-1 text-base font-semibold text-foreground"
          >
            {productName}
          </h3>
          <p className="text-xs text-muted-foreground">{heading}</p>
        </div>
        {pickerBody}
      </PopoverContent>
    </Popover>
  )
}
