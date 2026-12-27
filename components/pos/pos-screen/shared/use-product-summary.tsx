"use client"

import { useTranslations } from "next-intl"

import { useMoney, usePricing } from "./hooks"
import type { Product } from "./logic"

const LOW_STOCK = 5

/** Price, discount and stock state of a product card. */
export function useProductSummary(product: Product) {
  const t = useTranslations("POS")
  const money = useMoney()
  const resolvePrice = usePricing()

  const options = product.variants.length
  const sources = options > 0 ? product.variants : [product]
  const prices = sources.map(resolvePrice)
  const cheapest = prices.reduce((a, b) =>
    (b.price ?? Infinity) < (a.price ?? Infinity) ? b : a
  )
  const varies = prices.some((p) => p.price !== cheapest.price)
  const unpriced = prices.every((p) => p.price === null)
  const tracked = sources.some((s) => s.tracked)
  const soldOut = sources.every((s) => s.tracked && s.stock <= 0)
  const stock = sources.reduce((sum, s) => sum + (s.tracked ? s.stock : 0), 0)
  const allTracked = sources.every((s) => s.tracked)

  const stockLabel = soldOut
    ? t("STOCK.OUT")
    : !tracked || !allTracked
      ? t("STOCK.AVAILABLE")
      : stock <= LOW_STOCK
        ? t("STOCK.LOW", { count: stock })
        : t("STOCK.IN", { count: stock })

  const price = money(cheapest.price)

  return {
    money,
    options,
    cheapest,
    price: varies ? t("FROM_PRICE", { price }) : price,
    disabled: soldOut || unpriced,
    lowStock: soldOut || (allTracked && stock <= LOW_STOCK),
    stockLabel,
  }
}
