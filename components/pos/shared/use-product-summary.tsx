"use client"

import { useTranslations } from "next-intl"

import { useMoney, usePricing } from "./hooks"
import type { Product } from "./logic"

/** Price, discount and stock state of a product card. */
export function useProductSummary(product: Product) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()

  const options = product.product_variants.length
  const sources = options > 0 ? product.product_variants : [product]
  const prices = sources.map((source) =>
    resolvePrice({
      price: source.price,
      compareAtPrice: source.compare_at_price,
      currency: source.pricing_currency ?? "SYP",
    })
  )
  const cheapest = prices.reduce((a, b) =>
    (b.price ?? Infinity) < (a.price ?? Infinity) ? b : a
  )
  const varies = prices.some((p) => p.price !== cheapest.price)
  const unpriced = prices.every((p) => p.price === null)
  const tracked = sources.some((s) => s.track_inventory)
  const soldOut = sources.every((s) => s.track_inventory && s.stock_quantity <= 0)
  const stock = sources.reduce(
    (sum, s) => sum + (s.track_inventory ? s.stock_quantity : 0),
    0
  )
  const allTracked = sources.every((s) => s.track_inventory)

  const threshold = sources.reduce<number | null>((min, s) => {
    if (!s.track_inventory || s.low_stock_threshold === null) return min
    return min === null ? s.low_stock_threshold : Math.min(min, s.low_stock_threshold)
  }, null)

  const isLowStock =
    soldOut || (allTracked && threshold !== null && stock <= threshold)

  const stockLabel = soldOut
    ? t("STOCK.OUT")
    : !tracked || !allTracked
      ? t("STOCK.AVAILABLE")
      : isLowStock
        ? t("STOCK.LOW", { count: stock })
        : t("STOCK.IN", { count: stock })

  const price = money(cheapest.price)

  return {
    money,
    options,
    cheapest,
    price: varies ? t("FROM_PRICE", { price }) : price,
    disabled: soldOut || unpriced,
    lowStock: isLowStock,
    stockLabel,
  }
}