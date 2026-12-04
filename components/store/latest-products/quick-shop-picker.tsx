"use client"

/**
 * @file components/store/home/latest-products/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع لأحدث المنتجات (BottomSheet فقط).
 */

import * as React from "react"
import { useRouter } from "@/i18n/navigation"
import { useLocale, useTranslations } from "next-intl"
import { CheckIcon, Loader2Icon, MinusIcon, PlusIcon } from "lucide-react"
import { toast } from "sonner"

import { cn } from "@/lib/utils"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useCart } from "@/lib/context/cart-context"
import { Button } from "@/components/ui/button"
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

interface VariantPresentation {
  title: string
  primarySwatch: string | null
  accessibleLabel: string
}

function getVariantPresentation(
  variant: LatestProductsVariant,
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

  const attributeValues: string[] = []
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

      attributeValues.push(val)
    }
  }

  const trimmedName = variant.name?.trim() ?? ""
  if (!primarySwatch && trimmedName) {
    primarySwatch = resolveCssColor(trimmedName)
  }

  const valuesOnly = attributeValues.join(" · ")
  const title = trimmedName || valuesOnly || fallbackLabel
  const detailParts = [
    title,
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
    <div dir={isRtl ? "rtl" : "ltr"} className="space-y-5">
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
                disabled={out || isAdding}
                onClick={() => handleSelectVariant(variant)}
                aria-pressed={selected}
                aria-label={accessibleLabel}
                title={accessibleLabel}
                className={cn(
                  "flex w-full items-center gap-3 rounded-2xl border p-3 text-start outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed motion-reduce:transition-none",
                  selected && !out
                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                    : "border-border hover:border-foreground/30",
                  out && "opacity-40",
                  isAdding && !out && "opacity-60"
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

  return (
    <BottomSheet open={open} onOpenChange={handleOpenChange}>
      <BottomSheetTrigger asChild disabled={isAdding}>
        {children}
      </BottomSheetTrigger>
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
      </BottomSheetContent>
    </BottomSheet>
  )
}
