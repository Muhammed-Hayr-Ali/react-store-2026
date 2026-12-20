/**
 * @file lib/config/shipping.ts
 * @role Hybrid shipping fee calculation in raw SYP integers (matching database & checkout flow).
 */

export const SHIPPING_CONFIG = {
  /** رسوم التوصيل الثابتة بالليرة السورية */
  FLAT_FEE: 150,
  /** الحد الأدنى للطلب للحصول على توصيل مجاني بالليرة السورية */
  FREE_SHIPPING_THRESHOLD: 1500,
} as const

export interface ShippingCalculation {
  deliveryFee: number
  isFreeShipping: boolean
  amountRemainingForFree: number
  progressPercent: number
}

export function calculateShipping(subtotal: number): ShippingCalculation {
  const safeSubtotal = Number.isFinite(subtotal)
    ? Math.max(0, Math.round(subtotal))
    : 0
  const threshold = SHIPPING_CONFIG.FREE_SHIPPING_THRESHOLD

  if (threshold <= 0) {
    return {
      deliveryFee: 0,
      isFreeShipping: true,
      amountRemainingForFree: 0,
      progressPercent: 100,
    }
  }

  if (safeSubtotal <= 0) {
    return {
      deliveryFee: 0,
      isFreeShipping: false,
      amountRemainingForFree: threshold,
      progressPercent: 0,
    }
  }

  const isFreeShipping = safeSubtotal >= threshold
  const amountRemainingForFree = isFreeShipping ? 0 : threshold - safeSubtotal
  const progressPercent = Math.min(
    100,
    Math.round((safeSubtotal / threshold) * 100)
  )

  return {
    deliveryFee: isFreeShipping ? 0 : SHIPPING_CONFIG.FLAT_FEE,
    isFreeShipping,
    amountRemainingForFree,
    progressPercent,
  }
}