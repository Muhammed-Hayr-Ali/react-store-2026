"use client"

/**
 * @file components/store/home/latest-products/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع لأحدث المنتجات (BottomSheet على الجوال وDialog على الشاشات الأكبر).
 */

import * as React from "react"
import { createPortal } from "react-dom"
import { useRouter } from "@/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import { CheckIcon, Loader2Icon, MinusIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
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
  LatestProductsItem,
  LatestProductsVariant,
} from "@/lib/actions/store/get-latest-products/types"

interface QuickShopPickerProps {
  productId: string
  productName: string
  product: LatestProductsItem
  formatPrice: (value: number) => string
  isAdding?: boolean
  onAddingChange?: (adding: boolean) => void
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
  LatestProductsVariant,
  "track_inventory" | "stock_quantity"
>

const isOut = (item: StockInfo) =>
  item.track_inventory && item.stock_quantity <= 0

const getMaxQuantity = (item: StockInfo) =>
  item.track_inventory
    ? Math.max(1, item.stock_quantity)
    : MAX_UNTRACKED_QUANTITY

const isAuthError = (error?: string): boolean => {
  if (!error) return false
  const code = error.toUpperCase()
  return (
    code.includes("UNAUTHORIZED") ||
    code.includes("UNAUTHENTICATED") ||
    code.includes("AUTH") ||
    code.includes("LOGIN")
  )
}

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
  accessibleLabel: string
}

function getVariantPresentation(
  variant: LatestProductsVariant,
  fallbackLabel: string
): VariantPresentation {
  const attributes =
    variant.attributes &&
    typeof variant.attributes === "object" &&
    !Array.isArray(variant.attributes)
      ? variant.attributes
      : null

  let swatchColor: string | null = null

  if (attributes) {
    for (const [key, rawValue] of Object.entries(attributes)) {
      if (rawValue === null || rawValue === undefined) continue
      const val = String(rawValue).trim()
      if (!val) continue

      if (isColorAttributeKey(key)) {
        const resolved = resolveCssColor(val)
        if (resolved && !swatchColor) {
          swatchColor = resolved
        }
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

  return {
    swatchColor,
    accessibleLabel: swatchColor || fallbackLabel,
  }
}

function getInitialVariantId(variants: LatestProductsVariant[]): string {
  return variants.find((v) => !isOut(v))?.id ?? variants[0]?.id ?? ""
}

export function QuickShopPicker({
  productId,
  productName,
  product,
  formatPrice,
  isAdding: externalIsAdding,
  onAddingChange,
  children,
}: QuickShopPickerProps) {
  const t = useTranslations("LatestProducts")
  const locale = useLocale()
  const router = useRouter()
  const isRtl = locale.startsWith("ar")
  const isMobile = useIsMobile()
  const { addItem } = useCart()
  // حالة خاصة بهذا المنتج: isPending في useCart مشتركة بين كل المنتجات
  const [internalIsAdding, setInternalIsAdding] = React.useState(false)
  const isAdding = externalIsAdding ?? internalIsAdding
  const [open, setOpen] = React.useState(false)

  const setAddingState = React.useCallback(
    (value: boolean) => {
      setInternalIsAdding(value)
      onAddingChange?.(value)
    },
    [onAddingChange]
  )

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
    if (isAdding && !nextOpen) return
    setOpen(nextOpen)
    if (!nextOpen) setQuantity(1)
  }

  const handleSelectVariant = (variant: LatestProductsVariant) => {
    if (isAdding) return
    setSelectedId(variant.id)
    setQuantity((prev) => Math.min(prev, getMaxQuantity(variant)))
  }

  const handleAdd = async () => {
    if (isOutOfStock || isAdding) return
    setAddingState(true)
    try {
      const result = await addItem({
        product_id: productId,
        ...(selectedVariant ? { variant_id: selectedVariant.id } : {}),
        quantity: safeQuantity,
      })
      if (result.success) {
        setOpen(false)
        setQuantity(1)
      } else if (isAuthError(result.error)) {
        toast.error(t("LOGIN_REQUIRED_CART"), {
          action: {
            label: t("SIGN_IN_ACTION"),
            onClick: () => router.push(APP_ROUTES.AUTH.LOGIN),
          },
        })
      } else {
        toast.error(t("ADD_TO_CART_ERROR"))
      }
    } catch {
      toast.error(t("ADD_TO_CART_UNEXPECTED_ERROR"))
    } finally {
      setAddingState(false)
    }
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
            const { swatchColor, accessibleLabel } = getVariantPresentation(
              variant,
              t("OPTION_FALLBACK", { index: idx + 1 })
            )

            return (
              <button
                key={variant.id}
                type="button"
                disabled={out || isAdding}
                onClick={() => handleSelectVariant(variant)}
                aria-pressed={selected}
                aria-label={accessibleLabel}
                title={accessibleLabel}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border p-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed motion-reduce:transition-none",
                  selected && !out
                    ? "border-primary ring-1 ring-primary"
                    : "border-border hover:border-foreground/30",
                  out && "opacity-40",
                  isAdding && !out && "opacity-60"
                )}
              >
                {thumb && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={thumb}
                    alt={`${productName} — ${accessibleLabel}`}
                    loading="lazy"
                    decoding="async"
                    className="size-12 shrink-0 rounded-xl bg-muted/60 object-contain p-1"
                  />
                )}

                <span className="min-w-0 flex-1">
                  {swatchColor && (
                    <span
                      aria-hidden="true"
                      className="mb-1 inline-block size-4 shrink-0 rounded-full border border-foreground/20 shadow-xs"
                      style={{ backgroundColor: swatchColor }}
                    />
                  )}
                  <span className="block text-xs text-muted-foreground">
                    {out
                      ? t("OUT_OF_STOCK")
                      : variant.track_inventory
                        ? t("STOCK_LEFT", { count: variant.stock_quantity })
                        : t("IN_STOCK")}
                  </span>
                </span>

                <bdi className="shrink-0 text-sm text-foreground tabular-nums">
                  {formatPrice(variant.price)}
                </bdi>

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

      <div className="flex items-center gap-3">
        <div className="inline-flex h-11 shrink-0 items-center rounded-full bg-muted px-1">
          <button
            type="button"
            disabled={isOutOfStock || safeQuantity <= 1 || isAdding}
            onClick={() => setQuantity(Math.max(1, safeQuantity - 1))}
            aria-label={t("DECREASE_QUANTITY_ARIA")}
            className="flex size-9 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-30"
          >
            <MinusIcon aria-hidden="true" className="size-3.5" />
          </button>

          <span className="min-w-8 text-center text-sm font-medium tabular-nums">
            {safeQuantity}
          </span>

          <button
            type="button"
            disabled={isOutOfStock || safeQuantity >= maxStock || isAdding}
            onClick={() => setQuantity(Math.min(maxStock, safeQuantity + 1))}
            aria-label={t("INCREASE_QUANTITY_ARIA")}
            className="flex size-9 items-center justify-center rounded-full text-foreground outline-none transition-colors hover:bg-background focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-30"
          >
            <PlusIcon aria-hidden="true" className="size-3.5" />
          </button>
        </div>

        <Button
          type="button"
          disabled={isOutOfStock || isAdding}
          aria-disabled={isOutOfStock || isAdding}
          aria-busy={isAdding}
          onClick={handleAdd}
          className="h-11 flex-1 rounded-full px-5 text-sm font-medium disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isAdding && (
            <Loader2Icon aria-hidden="true" className="size-4 animate-spin" />
          )}
          <span>
            {isOutOfStock
              ? t("UNAVAILABLE_CTA")
              : isAdding
                ? t("ADDING_CTA")
                : t("ADD_TO_CART_CTA")}
          </span>
        </Button>
      </div>
    </div>
  )

  const heading = isSimple
    ? t("CHOOSE_QUANTITY_HEADING")
    : t("SELECT_OPTION_HEADING")

  if (isMobile) {
    return (
      <BottomSheet open={open} onOpenChange={handleOpenChange}>
        <BottomSheetTrigger asChild disabled={isAdding}>
          {children}
        </BottomSheetTrigger>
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
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild disabled={isAdding}>
        {children}
      </DialogTrigger>
      <DialogContent
        dir={isRtl ? "rtl" : "ltr"}
        className="max-h-[85dvh] overflow-y-auto rounded-3xl border-border/50 bg-background/90 p-5 shadow-2xl backdrop-blur-2xl sm:max-w-md"
      >
        <DialogHeader className="text-start">
          <DialogTitle
            dir="auto"
            className="line-clamp-1 text-base font-semibold text-foreground"
          >
            {productName}
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            {heading}
          </DialogDescription>
        </DialogHeader>
        {pickerBody}
      </DialogContent>
    </Dialog>
  )
}
