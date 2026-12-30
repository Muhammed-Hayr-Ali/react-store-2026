/**
 * منطق التحويل المعتمد (نفسه في currency-context)، بدون "use client"
 * ليستعمله الخادم والواجهة معاً. أسعار USD مخزنة بالسنت.
 */
export function ceilToNearestFive(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN
  if (value <= 0) return 0
  return Math.ceil(Number(value.toFixed(6)) / 5) * 5
}

export function toSyp(
  price: number,
  currency: string,
  storeRate: number
): number {
  if (!Number.isFinite(price)) return Number.NaN
  if (currency === "SYP") return price
  if (currency !== "USD" || !(storeRate > 0)) return Number.NaN
  return ceilToNearestFive((price * storeRate) / 100)
}
