"use client"

/**
 * @file components/shared/quick-shop-picker.tsx
 * @description منتقي المتغيرات والكمية السريع باستخدام BottomSheet موحد للجوال والديسكتوب.
 */

import * as React from "react"
import { useFormatter, useLocale, useTranslations } from "next-intl"
import { CheckIcon, Loader2Icon, MinusIcon, PlusIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { useCart } from "@/lib/context/cart-context"
import { useCurrency } from "@/lib/context/currency-context"
import { Button } from "@/components/ui/button"
import { ScrollArea } from "@/components/ui/scroll-area"
import {
  BottomSheet,
  BottomSheetBody,
  BottomSheetContent,
  BottomSheetDescription,
  BottomSheetFooter,
  BottomSheetHeader,
  BottomSheetTitle,
  BottomSheetTrigger,
} from "@/components/shared/bottom-sheet"
import type { PricingCurrency } from "@/lib/actions/products/types"
import { SCROLL_AREA } from "@/lib/config/app_config"
import { CartIcon } from "./icons"

export interface QuickShopVariant {
  id: string
  name?: string | null
  sku?: string | null
  attributes?: unknown
  price: number | string | null
  compare_at_price?: number | string | null
  stock_quantity: number
  track_inventory: boolean
  low_stock_threshold?: number | null
  image_url?: string | null
  pricing_currency?: PricingCurrency | string | null
}

export interface QuickShopProduct {
  id: string
  name: string
  slug?: string
  default_image_url?: string | null
  price: number | string | null
  compare_at_price?: number | string | null
  stock_quantity: number
  track_inventory: boolean
  low_stock_threshold?: number | null
  pricing_currency?: PricingCurrency | string | null
  product_variants?: readonly QuickShopVariant[]
}

export interface QuickShopPickerProps {
  productId: string
  name: string
  imageUrl?: string | null
  price: number | string | null
  compareAtPrice?: number | string | null
  stockQuantity: number
  trackInventory: boolean
  lowStockThreshold?: number | null
  pricingCurrency?: PricingCurrency | string | null
  variants?: readonly QuickShopVariant[]
  onOpenChange?: (open: boolean) => void
  children: React.ReactElement
}

const MAX_UNTRACKED_QUANTITY = 99
const DEFAULT_LOW_STOCK_THRESHOLD = 5

function normalizeCurrency(
  value: unknown,
  fallback: PricingCurrency = "SYP"
): PricingCurrency {
  if (typeof value === "string") {
    const normalized = value.trim().toUpperCase()
    if (normalized === "USD" || normalized === "SYP") {
      return normalized
    }
  }
  return fallback
}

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
    lower.includes("color") || lower.includes("colour") || lower.includes("لون")
  )
}

type StockInfo = Pick<
  QuickShopVariant,
  "track_inventory" | "stock_quantity" | "low_stock_threshold"
>

const isOut = (item: StockInfo) =>
  item.track_inventory && item.stock_quantity <= 0

const isLow = (item: StockInfo) => {
  if (isOut(item) || !item.track_inventory) return false
  const threshold = item.low_stock_threshold ?? DEFAULT_LOW_STOCK_THRESHOLD
  return threshold > 0 && item.stock_quantity <= threshold
}

const getMaxQuantity = (item: StockInfo) =>
  item.track_inventory
    ? Math.max(1, item.stock_quantity)
    : MAX_UNTRACKED_QUANTITY

function getDiscountPercent(
  price: number | null,
  compareAt: number | null
): number | null {
  if (price == null || compareAt == null || price <= 0 || compareAt <= price) {
    return null
  }
  return Math.round(((compareAt - price) / compareAt) * 100)
}

interface VariantPresentation {
  title: string
  primarySwatch: string | null
  accessibleLabel: string
}

function getVariantPresentation(
  variant: QuickShopVariant,
  fallbackLabel: string,
  formattedPrice: string,
  stockLabel: string
): VariantPresentation {
  const rawAttributes =
    variant.attributes &&
    typeof variant.attributes === "object" &&
    !Array.isArray(variant.attributes)
      ? (variant.attributes as Record<string, unknown>)
      : null

  const attributeValues: string[] = []
  let primarySwatch: string | null = null

  if (rawAttributes) {
    for (const [key, rawValue] of Object.entries(rawAttributes)) {
      if (rawValue === null || rawValue === undefined) continue
      const val = String(rawValue).trim()
      if (!val) continue

      if (!primarySwatch && (isColorAttributeKey(key) || isListedColor(val))) {
        primarySwatch = resolveCssColor(val)
      }

      attributeValues.push(val)
    }
  }

  const title =
    attributeValues.length > 0
      ? attributeValues.join(" · ")
      : variant.name?.trim() || fallbackLabel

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

function getInitialVariantId(variants: readonly QuickShopVariant[]): string {
  return variants.find((v) => !isOut(v))?.id ?? variants[0]?.id ?? ""
}

export function QuickShopPicker({
  productId,
  name,
  imageUrl = null,
  price,
  compareAtPrice = null,
  stockQuantity,
  trackInventory,
  lowStockThreshold = null,
  pricingCurrency = "SYP",
  variants = [],
  onOpenChange,
  children,
}: QuickShopPickerProps) {
  const locale = useLocale()
  const format = useFormatter()
  const isRtl = locale.startsWith("ar")
  const currencySymbol = isRtl ? "ل.س" : "SYP"
  const t = useTranslations("QuickShop")
  const { addItem, isPending } = useCart()
  const { convertUsdToSyp, hasValidRate } = useCurrency()
  const [open, setOpen] = React.useState(false)

  const onOpenChangeRef = React.useRef(onOpenChange)
  React.useEffect(() => {
    onOpenChangeRef.current = onOpenChange
  }, [onOpenChange])

  const productName = name.trim()
  const productCurrency = normalizeCurrency(pricingCurrency, "SYP")
  const isSimple = variants.length === 0

  const toDisplaySyp = (
    amount: number | string | null | undefined,
    currency: PricingCurrency
  ): number | null => {
    if (amount == null) return null
    const numeric = Number(amount)
    if (!Number.isFinite(numeric)) return null
    if (currency !== "USD") return Math.round(numeric)
    return hasValidRate ? convertUsdToSyp(numeric) : Math.round(numeric)
  }

  const formatAmount = (amount: number) =>
    `${format.number(amount, { maximumFractionDigits: 0 })} ${currencySymbol}`

  const getStockBadge = (item: StockInfo) => {
    if (isOut(item)) {
      return {
        label: t("OUT_OF_STOCK"),
        badge: "bg-destructive/10 text-destructive",
        dot: "bg-destructive",
      }
    }
    if (isLow(item)) {
      return {
        label: t("LOW_STOCK"),
        badge: "bg-amber-500/10 text-amber-700 dark:text-amber-400",
        dot: "bg-amber-500",
      }
    }
    return {
      label: t("IN_STOCK"),
      badge: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
      dot: "bg-emerald-500",
    }
  }

  const defaultId = getInitialVariantId(variants)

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

  const productStock: StockInfo = {
    track_inventory: trackInventory,
    stock_quantity: stockQuantity,
    low_stock_threshold: lowStockThreshold,
  }
  const sellable: StockInfo = selectedVariant ?? productStock
  const isOutOfStock = isOut(sellable)
  const maxStock = getMaxQuantity(sellable)
  const safeQuantity = Math.min(quantity, maxStock)

  const unitCurrency = normalizeCurrency(
    selectedVariant?.pricing_currency,
    productCurrency
  )
  const unitPrice = selectedVariant?.price ?? price ?? null
  const unitPriceSyp = toDisplaySyp(unitPrice, unitCurrency)
  const subtotalLabel =
    unitPriceSyp != null && !isOutOfStock
      ? formatAmount(unitPriceSyp * safeQuantity)
      : null

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    onOpenChangeRef.current?.(nextOpen)
    if (!nextOpen) setQuantity(1)
  }

  const handleSelectVariant = (variant: QuickShopVariant) => {
    setSelectedId(variant.id)
    setQuantity((prev) => Math.min(prev, getMaxQuantity(variant)))
  }

  const handleIncreaseQuantity = () => {
    if (isOutOfStock || safeQuantity >= maxStock || isPending) return
    setQuantity((prev) => Math.min(maxStock, Math.max(1, prev) + 1))
  }

  const handleDecreaseQuantity = () => {
    if (isOutOfStock || safeQuantity <= 1 || isPending) return
    setQuantity((prev) => Math.max(1, Math.min(maxStock, prev) - 1))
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

  const latestKeyActionsRef = React.useRef({
    handleAdd,
    handleDecreaseQuantity,
    handleIncreaseQuantity,
    isDisabled: isOutOfStock || isPending,
    canIncrease: !isOutOfStock && safeQuantity < maxStock && !isPending,
    canDecrease: !isOutOfStock && safeQuantity > 1 && !isPending,
  })

  React.useEffect(() => {
    latestKeyActionsRef.current = {
      handleAdd,
      handleDecreaseQuantity,
      handleIncreaseQuantity,
      isDisabled: isOutOfStock || isPending,
      canIncrease: !isOutOfStock && safeQuantity < maxStock && !isPending,
      canDecrease: !isOutOfStock && safeQuantity > 1 && !isPending,
    }
  })

  React.useEffect(() => {
    if (!open) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return

      const activeElement = document.activeElement as HTMLElement | null
      if (
        activeElement &&
        (activeElement.tagName === "INPUT" ||
          activeElement.tagName === "TEXTAREA" ||
          activeElement.tagName === "SELECT" ||
          activeElement.isContentEditable)
      ) {
        return
      }

      const actions = latestKeyActionsRef.current

      if (event.key === "+" || event.key === "=" || event.code === "NumpadAdd") {
        if (!actions.canIncrease) return
        event.preventDefault()
        actions.handleIncreaseQuantity()
      } else if (
        event.key === "-" ||
        event.key === "_" ||
        event.code === "NumpadSubtract"
      ) {
        if (!actions.canDecrease) return
        event.preventDefault()
        actions.handleDecreaseQuantity()
      } else if (event.key === "Enter" || event.code === "NumpadEnter") {
        // اترك أزرار اختيار المتغيرات (aria-pressed) والروابط تتصرف بشكلها الطبيعي عند التركيز عليها
        if (activeElement?.getAttribute("aria-pressed") !== null) return
        if (activeElement?.tagName === "A") return
        if (actions.isDisabled) return
        event.preventDefault()
        void actions.handleAdd()
      }
    }

    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [open])

  const simpleStockBadge = getStockBadge(productStock)
  const simplePriceSyp = toDisplaySyp(price, productCurrency)
  const simpleCompareSyp = toDisplaySyp(compareAtPrice, productCurrency)
  const simpleDiscount = getDiscountPercent(simplePriceSyp, simpleCompareSyp)

  const heading = isSimple ? t("CHOOSE_QUANTITY") : t("SELECT_OPTION")

  return (
    <BottomSheet open={open} onOpenChange={handleOpenChange}>
      <BottomSheetTrigger asChild>{children}</BottomSheetTrigger>
      <BottomSheetContent
        dir={isRtl ? "rtl" : "ltr"}
        ariaLabel={productName}
        className="overflow-hidden"
      >
        <BottomSheetHeader className="gap-1.5 pb-2">
          <BottomSheetDescription className="text-xs font-medium text-primary">
            {heading}
          </BottomSheetDescription>
          <div className="flex items-baseline justify-between gap-3">
            <BottomSheetTitle
              dir="auto"
              className="line-clamp-1 text-base font-bold"
            >
              {productName}
            </BottomSheetTitle>
            {subtotalLabel && (
              <span className="shrink-0 text-xs font-semibold text-muted-foreground tabular-nums">
                <bdi>{subtotalLabel}</bdi>
              </span>
            )}
          </div>
        </BottomSheetHeader>

        <BottomSheetBody className="px-0 py-1">
          {isSimple ? (
            <div className="px-4 py-1">
              <div className="flex w-full items-center gap-3.5 rounded-2xl border border-primary/80 bg-primary/5 p-3.5 text-start ring-1 ring-primary/30">
                {imageUrl && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={imageUrl}
                    alt={productName}
                    loading="lazy"
                    decoding="async"
                    className="size-14 shrink-0 rounded-[50%] corner-squircle bg-background object-cover object-center"
                  />
                )}

                <div className="min-w-0 flex-1 space-y-1.5">
                  <p className="truncate text-sm font-semibold text-foreground">
                    <bdi>{productName}</bdi>
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 font-medium",
                        simpleStockBadge.badge
                      )}
                    >
                      <span
                        className={cn(
                          "size-1.5 rounded-full",
                          simpleStockBadge.dot
                        )}
                      />
                      {simpleStockBadge.label}
                    </span>
                    {!isOutOfStock && trackInventory && (
                      <span className="text-muted-foreground tabular-nums">
                        {t("STOCK_LEFT", { count: stockQuantity })}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-end gap-0.5 text-end">
                  {simplePriceSyp != null && (
                    <bdi className="text-sm font-bold text-foreground tabular-nums">
                      {formatAmount(simplePriceSyp)}
                    </bdi>
                  )}
                  {simpleDiscount != null && simpleCompareSyp != null && (
                    <div className="flex items-center gap-1.5">
                      <del className="text-xs text-muted-foreground/70 tabular-nums">
                        <bdi>{formatAmount(simpleCompareSyp)}</bdi>
                      </del>
                      <span
                        dir="ltr"
                        className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive"
                      >
                        -{simpleDiscount}%
                      </span>
                    </div>
                  )}
                </div>

                {!isOutOfStock && (
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xs">
                    <CheckIcon className="size-3.5" />
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="w-full min-w-0 overflow-hidden">
              <ScrollArea
                type="hover"
                dir={isRtl ? "rtl" : "ltr"}
                className={cn(
                  "h-74 w-full max-w-full sm:h-72",
                  "[&_[data-radix-scroll-area-viewport]>div]:block! [&_[data-slot=scroll-area-viewport]>div]:block!",
                  SCROLL_AREA
                )}
              >
                <div className="w-full min-w-0 space-y-2.5 px-4 pt-1.5 pb-2">
                  {variants.map((variant, idx) => {
                    const out = isOut(variant)
                    const stockBadge = getStockBadge(variant)
                    const selected = variant.id === selectedVariant?.id
                    const thumb = variant.image_url || imageUrl

                    const variantCurrency = normalizeCurrency(
                      variant.pricing_currency,
                      productCurrency
                    )
                    const variantPriceSyp = toDisplaySyp(
                      variant.price,
                      variantCurrency
                    )
                    const variantCompareSyp = toDisplaySyp(
                      variant.compare_at_price,
                      variantCurrency
                    )
                    const formattedPrice =
                      variantPriceSyp != null
                        ? formatAmount(variantPriceSyp)
                        : ""
                    const discount = getDiscountPercent(
                      variantPriceSyp,
                      variantCompareSyp
                    )

                    const { title, primarySwatch, accessibleLabel } =
                      getVariantPresentation(
                        variant,
                        t("OPTION_FALLBACK", { index: idx + 1 }),
                        formattedPrice,
                        stockBadge.label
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
                          "flex w-full min-w-0 items-center gap-3.5 overflow-hidden rounded-2xl border p-3 text-start transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed motion-reduce:transition-none",
                          selected && !out
                            ? "border-primary/80 bg-primary/5 ring-1 ring-primary/30"
                            : "border-border/80 bg-background/60 hover:border-foreground/30 hover:bg-muted/30",
                          out && "opacity-45"
                        )}
                      >
                        {thumb && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={thumb}
                            alt={`${productName} — ${title}`}
                            loading="lazy"
                            decoding="async"
                            className="size-12 shrink-0 rounded-[50%] corner-squircle bg-muted/60 object-cover object-center"
                          />
                        )}

                        <span className="min-w-0 flex-1 space-y-1">
                          <span className="flex min-w-0 items-center gap-1.5">
                            {primarySwatch && (
                              <span
                                aria-hidden="true"
                                className="size-3.5 shrink-0 rounded-full border border-foreground/20"
                                style={{ backgroundColor: primarySwatch }}
                              />
                            )}
                            <span className="truncate text-sm font-medium text-foreground">
                              <bdi>{title}</bdi>
                            </span>
                          </span>

                          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium",
                                stockBadge.badge
                              )}
                            >
                              <span
                                className={cn(
                                  "size-1.5 rounded-full",
                                  stockBadge.dot
                                )}
                              />
                              {stockBadge.label}
                            </span>
                            {!out && variant.track_inventory && (
                              <span className="tabular-nums">
                                {t("STOCK_LEFT", {
                                  count: variant.stock_quantity,
                                })}
                              </span>
                            )}
                            {variant.sku?.trim() && (
                              <span className="font-mono tabular-nums">
                                · <bdi>{variant.sku.trim()}</bdi>
                              </span>
                            )}
                          </span>
                        </span>

                        <span className="flex shrink-0 flex-col items-end gap-0.5 text-end">
                          {variantPriceSyp != null && (
                            <bdi className="text-sm font-semibold text-foreground tabular-nums">
                              {formatAmount(variantPriceSyp)}
                            </bdi>
                          )}
                          {discount != null && variantCompareSyp != null && (
                            <span className="flex items-center gap-1">
                              <del className="text-xs text-muted-foreground/70 tabular-nums">
                                <bdi>{formatAmount(variantCompareSyp)}</bdi>
                              </del>
                              <span
                                dir="ltr"
                                className="rounded-full bg-destructive/10 px-1.5 py-0.5 text-[10px] font-semibold text-destructive"
                              >
                                -{discount}%
                              </span>
                            </span>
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
              </ScrollArea>
            </div>
          )}
        </BottomSheetBody>

        <BottomSheetFooter className="border-t border-border/60 bg-transparent pt-3">
          <div className="flex w-full items-center gap-2.5">
            <div
              role="group"
              aria-label={t("CHOOSE_QUANTITY")}
              className="inline-flex h-11 shrink-0 items-center rounded-xl border border-border bg-muted/40 p-1"
            >
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isOutOfStock || safeQuantity >= maxStock || isPending}
                onClick={handleIncreaseQuantity}
                aria-label={t("INCREASE_QUANTITY")}
                className="size-9 rounded-lg text-foreground hover:bg-background active:scale-95"
              >
                <PlusIcon className="size-4" />
              </Button>

              <span className="min-w-8 px-1.5 text-center text-sm font-semibold tabular-nums">
                {safeQuantity}
              </span>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={isOutOfStock || safeQuantity <= 1 || isPending}
                onClick={handleDecreaseQuantity}
                aria-label={t("DECREASE_QUANTITY")}
                className="size-9 rounded-lg text-foreground hover:bg-background active:scale-95"
              >
                <MinusIcon className="size-4" />
              </Button>
            </div>

            <Button
              type="button"
              disabled={isOutOfStock || isPending}
              onClick={handleAdd}
              className="h-11 flex-1 gap-2 rounded-xl text-sm font-semibold shadow-sm active:scale-[0.99]"
            >
              {isPending ? (
                <Loader2Icon className="size-4 animate-spin" />
              ) : (
                <CartIcon className="size-4.5 text-white" />
              )}
              <span className="truncate">
                {isOutOfStock ? t("UNAVAILABLE") : t("ADD_TO_CART")}
              </span>
            </Button>
          </div>
        </BottomSheetFooter>
      </BottomSheetContent>
    </BottomSheet>
  )
}