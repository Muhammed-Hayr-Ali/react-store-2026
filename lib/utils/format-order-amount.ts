/**
 * @file lib/utils/format-order-amount.ts
 * @role Deterministic currency formatter across Server (Node ICU) and Client (Browser ICU) to prevent hydration mismatches.
 */

const CURRENCY_SYMBOLS: Record<string, Record<string, string>> = {
  SYP: { ar: "ل.س", en: "SYP" },
  USD: { ar: "$", en: "$" },
}

export function formatOrderAmount(
  amount: number,
  currencyCode: string,
  locale: string
): string {
  const normalizedCode = (currencyCode || "SYP").toUpperCase()
  const baseLocale =
    locale.split("-")[0]?.toLowerCase() === "ar" ? "ar" : "en"

  const rawNumber = String(amount)
  const symbol =
    CURRENCY_SYMBOLS[normalizedCode]?.[baseLocale] ?? normalizedCode

  return baseLocale === "ar"
    ? `${rawNumber} ${symbol}`
    : `${symbol}${rawNumber}`
}