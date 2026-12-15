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
  const baseLocale = locale.split("-")[0]?.toLowerCase() === "ar" ? "ar" : "en"

  const formattedNumber = new Intl.NumberFormat(
    baseLocale === "ar" ? "ar-EG" : "en-US",
    {
      maximumFractionDigits: normalizedCode === "SYP" ? 0 : 2,
      minimumFractionDigits: 0,
    }
  ).format(amount)

  const symbol =
    CURRENCY_SYMBOLS[normalizedCode]?.[baseLocale] ?? normalizedCode

  return baseLocale === "ar"
    ? `${formattedNumber} ${symbol}`
    : `${symbol}${formattedNumber}`
}