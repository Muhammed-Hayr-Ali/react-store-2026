"use client"

/**
 * @file components/store/featured-hero-slider/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع للسلايدر (BottomSheet على الجوال وDialog على الشاشات الأكبر).
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  CheckIcon,
  Loader2Icon,
  MinusIcon,
  PlusIcon,
  ShoppingBagIcon,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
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
  product: FeaturedProductItem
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

function isListedColor(value: string): boolean {
  const trimmed = value.trim()
  const lower = trimmed.toLowerCase()
  return (
    isHexColor(trimmed) ||
    NAMED_COLORS.has(lower) ||
    Boolean(ARABIC_COLOR_MAP[lower])
  )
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
  title: string
  primarySwatch: string | null
  accessibleLabel: string
}

function getVariantPresentation(
  variant: FeaturedProductVariant,
  fallbackLabel: string,
  formattedPrice: string,
  stockLabel: string
): VariantPresentation {
  const rawAttributes =
    variant.attributes &&
    typeof variant.attributes === "object" &&
    !Array.isArray(variant.attributes)
      ? variant.attributes
      : null

  const textParts: string[] = []
  const ariaParts: string[] = []
  let primarySwatch: string | null = null

  if (rawAttributes) {
    for (const [key, rawValue] of Object.entries(rawAttributes)) {
      if (rawValue === null || rawValue === undefined) continue
      const val = String(rawValue).trim()
      if (!val) continue

      if (isColorAttributeKey(key)) {
        const swatchColor = resolveCssColor(val)
        if (swatchColor && !primarySwatch) {
          primarySwatch = swatchColor
        }
      }

      ariaParts.push(val)
      if (!isListedColor(val)) {
        textParts.push(val)
      }
    }
  }

  const trimmedName = variant.name?.trim() ?? ""
  if (trimmedName) {
    if (!primarySwatch) {
      primarySwatch = resolveCssColor(trimmedName)
    }
    ariaParts.push(trimmedName)
    if (!isListedColor(trimmedName)) {
      textParts.unshift(trimmedName)
    }
  }

  const title = textParts.join(" · ") || fallbackLabel
  const detailParts = [
    ...ariaParts,
    variant.sku?.trim() ? `SKU: ${variant.sku.trim()}` : null,
    stockLabel,
    formattedPrice,
  ].filter(Boolean)

  return {
    title,
    primarySwatch,
    accessibleLabel: detailParts.join(" — "),
  }
}

function getInitialVariantId(variants: FeaturedProductVariant[]): string {
  return variants.find((v) => !isOut(v))?.id ?? variants[0]?.id ?? ""
}

export function QuickShopPicker({
  product,
  onOpenChange,
  children,
}: QuickShopPickerProps) {
  const locale = useLocale()
  const isRtl = locale.startsWith("ar")
  const t = useTranslations("QuickShop")
  const isMobile = useIsMobile()
  const { addItem, isPending } = useCart()
  const { formatPrice } = useCurrency()
  const [open, setOpen] = React.useState(false)

  React.useEffect(() => () => onOpenChange?.(false), [onOpenChange])

  const productName = product.name.trim()
  const variants = product.product_variants
  const isSimple = variants.length === 0

  const defaultId = React.useMemo(
    () => getInitialVariantId(variants),
    [variants]
  )

  const [trackedProductId, setTrackedProductId] = React.useState(product.id)
  const [selectedId, setSelectedId] = React.useState<string>(defaultId)
  const [quantity, setQuantity] = React.useState<number>(1)

  if (trackedProductId !== product.id) {
    setTrackedProductId(product.id)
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
      product_id: product.id,
      ...(selectedVariant ? { variant_id: selectedVariant.id } : {}),
      quantity: safeQuantity,
    })
    if (result.success) handleOpenChange(false)
  }

  const simpleStockLabel = isOutOfStock
    ? t("OUT_OF_STOCK")
    : product.track_inventory
      ? t("STOCK_LEFT", { count: product.stock_quantity })
      : t("IN_STOCK")
  const simpleHasDiscount =
    product.price != null &&
    product.compare_at_price != null &&
    product.compare_at_price > product.price

  const pickerBody = (
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-4">
      {isSimple ? (
        <div className="flex w-full items-center gap-3 rounded-2xl border border-primary bg-primary/5 p-3 text-start ring-1 ring-primary">
          {product.default_image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={product.default_image_url}
              alt={productName}
              loading="lazy"
              decoding="async"
              className="size-12 shrink-0 rounded-xl bg-muted/60 object-contain p-1"
            />
          )}

          <div className="min-w-0 flex-1 space-y-1">
            <p className="truncate text-sm font-medium text-foreground">
              <bdi>{productName}</bdi>
            </p>
            <p className="text-xs text-muted-foreground">{simpleStockLabel}</p>
          </div>

          <div className="flex shrink-0 flex-col items-end gap-0.5 text-end">
            {product.price != null && (
              <bdi className="text-sm font-semibold text-foreground tabular-nums">
                {formatPrice(product.price)}
              </bdi>
            )}
            {simpleHasDiscount && product.compare_at_price != null && (
              <del className="text-xs text-muted-foreground tabular-nums">
                <bdi>{formatPrice(product.compare_at_price)}</bdi>
              </del>
            )}
          </div>

          {!isOutOfStock && (
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <CheckIcon className="size-3" />
            </span>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {variants.map((variant, idx) => {
            const out = isOut(variant)
            const selected = variant.id === selectedVariant?.id
            const thumb = variant.image_url || product.default_image_url
            const stockLabel = out
              ? t("OUT_OF_STOCK")
              : variant.track_inventory
                ? t("STOCK_LEFT", { count: variant.stock_quantity })
                : t("IN_STOCK")
            const formattedPrice =
              variant.price != null ? formatPrice(variant.price) : ""
            const hasDiscount =
              variant.price != null &&
              variant.compare_at_price != null &&
              variant.compare_at_price > variant.price

            const { title, primarySwatch, accessibleLabel } =
              getVariantPresentation(
                variant,
                t("OPTION_FALLBACK", { index: idx + 1 }),
                formattedPrice,
                stockLabel
              )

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
                  "flex w-full items-center gap-3 rounded-2xl border p-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed motion-reduce:transition-none",
                  selected && !out
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-foreground/30",
                  out && "opacity-40"
                )}
              >
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={`${productName} — ${title}`}
                    loading="lazy"
                    decoding="async"
                    className="size-12 shrink-0 rounded-xl bg-muted/60 object-contain p-1"
                  />
                )}

                <span className="min-w-0 flex-1 space-y-1">
                  <span className="flex items-center gap-1.5">
                    {primarySwatch && (
                      <span
                        aria-hidden="true"
                        className="size-3.5 shrink-0 rounded-full border border-foreground/20 shadow-xs"
                        style={{ backgroundColor: primarySwatch }}
                      />
                    )}
                    <span className="truncate text-sm font-medium text-foreground">
                      <bdi>{title}</bdi>
                    </span>
                  </span>

                  <span className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span>{stockLabel}</span>
                    {variant.sku?.trim() && (
                      <span className="tabular-nums">
                        · <bdi>{variant.sku.trim()}</bdi>
                      </span>
                    )}
                  </span>
                </span>

                <span className="flex shrink-0 flex-col items-end gap-0.5 text-end">
                  {variant.price != null && (
                    <bdi className="text-sm font-semibold text-foreground tabular-nums">
                      {formatPrice(variant.price)}
                    </bdi>
                  )}
                  {hasDiscount && variant.compare_at_price != null && (
                    <del className="text-xs text-muted-foreground tabular-nums">
                      <bdi>{formatPrice(variant.compare_at_price)}</bdi>
                    </del>
                  )}
                </span>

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
            aria-label={t("DECREASE_QUANTITY")}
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
            aria-label={t("INCREASE_QUANTITY")}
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
            {isOutOfStock ? t("UNAVAILABLE") : t("ADD_TO_CART")}
          </span>
        </Button>
      </div>
    </div>
  )

  const heading = isSimple
    ? t("CHOOSE_QUANTITY")
    : t("SELECT_OPTION")

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild>{children}</BottomSheetTrigger>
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
        </BottomSheetContent>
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
