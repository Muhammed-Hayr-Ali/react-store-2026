"use client"

/**
 * @file components/store/featured-hero-slider/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع للسلايدر (BottomSheet على الجوال وDialog على الشاشات الأكبر).
 */

import * as React from "react"
import { createPortal } from "react-dom"
import {
  CheckIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useCart } from "@/lib/context/cart-context"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import type {
  FeaturedProductItem,
  FeaturedProductVariant,
} from "@/lib/actions/store/get-featured-products/types"

interface QuickShopPickerProps {
  productId: string
  productName: string
  product: FeaturedProductItem
  isRtl: boolean
  formatPrice: (value: number) => string
  onOpenChange?: (open: boolean) => void
  children: React.ReactElement
}

const MAX_UNTRACKED_QUANTITY = 99

const NAMED_COLORS = new Set(
  "black white red green blue yellow orange purple pink brown gray grey silver gold beige navy teal maroon olive cyan magenta ivory khaki violet indigo turquoise coral crimson lavender".split(
    " "
  )
)

const ARABIC_COLOR_MAP: Record<string, string> = {
  احمر: "red",
  أحمر: "red",
  ازرق: "blue",
  أزرق: "blue",
  اخضر: "green",
  أخضر: "green",
  اصفر: "yellow",
  أصفر: "yellow",
  اسود: "black",
  أسود: "black",
  ابيض: "white",
  أبيض: "white",
  برتقالي: "orange",
  وردي: "pink",
  بنفسجي: "purple",
  رمادي: "gray",
  بني: "brown",
  ذهبي: "gold",
  فضي: "silver",
}

function isHexColor(value: string): boolean {
  return /^#([\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i.test(value.trim())
}

function resolveCssColor(value: string): string | null {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()

  if (ARABIC_COLOR_MAP[lower]) {
    return ARABIC_COLOR_MAP[lower]
  }

  if (
    NAMED_COLORS.has(lower) ||
    isHexColor(lower) ||
    /^(rgb|hsl)a?\([\d\s.,%/]+\)$/.test(lower)
  ) {
    return trimmed
  }

  return null
}

function isColorAttributeKey(key: string): boolean {
  const lower = key.toLowerCase()
  return (
    lower.includes("color") ||
    lower.includes("colour") ||
    lower.includes("لون")
  )
}

type StockInfo = Pick<
  FeaturedProductVariant,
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

interface VariantPresentation {
  swatchColor: string | null
  textLabel: string | null
  accessibleLabel: string
}

function getVariantPresentation(
  variant: FeaturedProductVariant,
  index: number,
  isRtl: boolean
): VariantPresentation {
  const fallbackLabel = isRtl ? `الخيار ${index + 1}` : `Option ${index + 1}`
  const attributes =
    variant.attributes &&
    typeof variant.attributes === "object" &&
    !Array.isArray(variant.attributes)
      ? variant.attributes
      : null

  let swatchColor: string | null = null
  const nonColorParts: string[] = []

  if (attributes) {
    for (const [key, rawValue] of Object.entries(attributes)) {
      if (rawValue === null || rawValue === undefined) continue
      const val = String(rawValue).trim()
      if (!val) continue

      if (isColorAttributeKey(key)) {
        const resolved = resolveCssColor(val)
        if (resolved && !swatchColor) {
          swatchColor = resolved
        } else if (!isHexColor(val)) {
          nonColorParts.push(val)
        }
      } else {
        nonColorParts.push(val)
      }
    }
  }

  const trimmedName = variant.name?.trim() ?? ""
  if (!swatchColor && trimmedName) {
    const directColor = resolveCssColor(trimmedName)
    if (directColor) {
      swatchColor = directColor
    }
  }

  const cleanName =
    trimmedName && !resolveCssColor(trimmedName) && !isHexColor(trimmedName)
      ? trimmedName
      : ""

  const textLabel =
    nonColorParts.length > 0
      ? nonColorParts.join(" / ")
      : cleanName || (swatchColor ? null : variant.sku?.trim() || fallbackLabel)

  const accessibleLabel =
    [swatchColor, textLabel].filter(Boolean).join(" — ") || fallbackLabel

  return {
    swatchColor,
    textLabel,
    accessibleLabel,
  }
}

function getInitialVariantId(variants: FeaturedProductVariant[]): string {
  return variants.find((v) => !isOut(v))?.id ?? variants[0]?.id ?? ""
}

export function QuickShopPicker({
  productId,
  productName,
  product,
  isRtl,
  formatPrice,
  onOpenChange,
  children,
}: QuickShopPickerProps) {
  const isMobile = useIsMobile()
  const { addItem, isPending } = useCart()
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => () => onOpenChange?.(false), [onOpenChange])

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
    onOpenChange?.(nextOpen)
    if (!nextOpen) setQuantity(1)
  }

  const handleSelectVariant = (variant: FeaturedProductVariant) => {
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
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      {isSimple ? (
        <div className="flex items-center gap-3">
          {product.default_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.default_image_url}
              alt={productName}
              loading="lazy"
              decoding="async"
              className="size-14 shrink-0 rounded-lg border border-border/50 bg-muted/40 object-contain p-0.5"
            />
          )}
          <p className="text-base font-bold text-primary tabular-nums">
            <bdi>{formatPrice(product.price)}</bdi>
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {variants.map((variant, idx) => {
            const out = isOut(variant)
            const selected = variant.id === selectedVariant?.id
            const thumb = variant.image_url || product.default_image_url
            const { swatchColor, textLabel, accessibleLabel } =
              getVariantPresentation(variant, idx, isRtl)

            return (
              <button
                key={variant.id}
                type="button"
                disabled={out}
                onClick={() => handleSelectVariant(variant)}
                aria-pressed={selected}
                aria-label={accessibleLabel}
                title={accessibleLabel}
                className={cn(
                  "group flex items-center gap-2.5 rounded-xl border p-2 text-start transition-all",
                  selected
                    ? "border-primary bg-primary/8 ring-1 ring-primary/30"
                    : "border-border/70 bg-background/60 hover:border-primary/40 hover:bg-muted/50",
                  out && "cursor-not-allowed opacity-45"
                )}
              >
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={`${productName} — ${accessibleLabel}`}
                    loading="lazy"
                    decoding="async"
                    className="size-11 shrink-0 rounded-lg border border-border/50 bg-muted/40 object-contain p-0.5"
                  />
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {swatchColor && (
                      <span
                        aria-hidden="true"
                        className="inline-block size-4 shrink-0 rounded-full border border-foreground/20 shadow-xs"
                        style={{ backgroundColor: swatchColor }}
                      />
                    )}
                    {textLabel && (
                      <p className="truncate text-xs font-semibold text-foreground">
                        {textLabel}
                      </p>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs font-bold text-primary tabular-nums">
                    {formatPrice(variant.price)}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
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
                  </p>
                </div>

                {selected && !out && (
                  <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                    <CheckIcon className="size-3" />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 border-t border-border/60 pt-3">
        <div className="inline-flex h-10 items-center rounded-full border border-border bg-muted/40 p-1">
          <button
            type="button"
            disabled={isOutOfStock || safeQuantity <= 1 || isPending}
            onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
            aria-label={isRtl ? "تقليل الكمية" : "Decrease quantity"}
            className="flex size-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-background disabled:opacity-40"
          >
            <MinusIcon className="size-3.5" />
          </button>

          <span className="min-w-8 text-center text-sm font-semibold tabular-nums">
            {safeQuantity}
          </span>

          <button
            type="button"
            disabled={isOutOfStock || safeQuantity >= maxStock || isPending}
            onClick={() => setQuantity(Math.min(maxStock, safeQuantity + 1))}
            aria-label={isRtl ? "زيادة الكمية" : "Increase quantity"}
            className="flex size-8 items-center justify-center rounded-full text-foreground transition-colors hover:bg-background disabled:opacity-40"
          >
            <PlusIcon className="size-3.5" />
          </button>
        </div>

        <Button
          type="button"
          disabled={isOutOfStock || isPending}
          onClick={handleAdd}
          className="h-10 flex-1 rounded-full px-4 text-sm font-semibold shadow-sm"
        >
          {isPending ? (
            <Loader2Icon className="size-4 animate-spin" />
          ) : (
            <ShoppingBagIcon className="size-4" />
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
              <p className="text-xs font-medium text-primary">{heading}</p>
              <h3
                dir="auto"
                className="line-clamp-1 text-base font-bold text-foreground"
              >
                {productName}
              </h3>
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent
        dir={isRtl ? "rtl" : "ltr"}
        className="max-h-[85dvh] overflow-y-auto rounded-2xl border-border/70 bg-background/95 p-5 shadow-xl backdrop-blur-xl"
      >
        <DialogHeader className="text-start">
          <DialogDescription className="text-xs font-medium text-primary">
            {heading}
          </DialogDescription>
          <DialogTitle
            dir="auto"
            className="line-clamp-1 text-base font-bold text-foreground"
          >
            {productName}
          </DialogTitle>
        </DialogHeader>
        {pickerBody}
      </DialogContent>
    </Dialog>
  )
}