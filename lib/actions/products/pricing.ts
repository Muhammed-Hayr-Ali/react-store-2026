/** اقتراح سعر بيع القطعة من تكلفة الطرد وعدد القطع. */
import type { PricingCurrency } from "./types"

/** نسب الربح المعروضة فوق تكلفة القطعة. */
export const SUGGESTED_MARKUPS = [10, 20, 30] as const

/** التقريب للأعلى: لمضاعفات 5 ليرات، أو 0.05 دولار. */
const ROUNDING_STEP: Record<PricingCurrency, number> = { SYP: 5, USD: 0.05 }

export function suggestSalePrice(
  packCost: number,
  unitsPerPack: number,
  currency: PricingCurrency,
  markupPercent: number
): number | null {
  if (!Number.isFinite(packCost) || packCost <= 0) return null
  if (!Number.isFinite(unitsPerPack) || unitsPerPack < 1) return null

  const price = (packCost / unitsPerPack) * (1 + markupPercent / 100)
  const step = ROUNDING_STEP[currency]
  // الطرح الصغير يمنع أخطاء الكسور العشرية من رفع السعر خطوة زائدة
  return Number((Math.ceil(price / step - 1e-9) * step).toFixed(2))
}
