/**
 * @file lib/utils/format-order-amount.ts
 * @role Formats an order monetary amount using its stored ISO currency code.
 */

export function formatOrderAmount(
  amount: number,
  currencyCode: string,
  locale: string
): string {
  try {
    return new Intl.NumberFormat(locale === "ar" ? "ar-SY" : "en-US", {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits: currencyCode === "SYP" ? 0 : 2,
    }).format(amount)
  } catch {
    return `${amount} ${currencyCode}`
  }
}