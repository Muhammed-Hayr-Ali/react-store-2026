export const STORE_CURRENCY_LABEL = "ل.س";

/**
 * تنسيق المبالغ المالية الصحيحة بالليرة السورية بدون كسور عشرية.
 * متوافق مع أعمدة bigint في قاعدة البيانات.
 */
export function formatCurrency(
  amount: number | bigint | null | undefined,
  options?: {
    showLabel?: boolean;
    locale?: string;
    fallback?: string;
  }
): string {
  const { showLabel = true, locale = "en-US", fallback = "0" } = options ?? {};

  if (amount === null || amount === undefined) {
    return showLabel ? `${fallback} ${STORE_CURRENCY_LABEL}` : fallback;
  }

  const numericValue =
    typeof amount === "bigint" ? Number(amount) : Number(amount);

  if (!Number.isFinite(numericValue)) {
    return showLabel ? `${fallback} ${STORE_CURRENCY_LABEL}` : fallback;
  }

  const formatted = new Intl.NumberFormat(locale, {
    maximumFractionDigits: 0,
  }).format(Math.round(numericValue));

  return showLabel ? `${formatted} ${STORE_CURRENCY_LABEL}` : formatted;
}