/**
 * @file lib/config/shipping.ts
 * @role Hybrid shipping fee calculation in USD cents (matching database & CurrencyProvider units).
 */

export const SHIPPING_CONFIG = {
  /** رسوم التوصيل الثابتة بسنتات الدولار (150 = $1.50) */
  FLAT_FEE_CENTS: 150,
  /** الحد الأدنى للطلب للحصول على توصيل مجاني بسنتات الدولار (1500 = $15.00) */
  FREE_SHIPPING_THRESHOLD_CENTS: 1500,
} as const

export interface ShippingCalculation {
  deliveryFeeCents: number
  isFreeShipping: boolean
  amountRemainingForFreeCents: number
  progressPercent: number
}

export function calculateShipping(subtotalInCents: number): ShippingCalculation {
  const safeSubtotal = Math.max(0, Math.round(subtotalInCents))
  const threshold = SHIPPING_CONFIG.FREE_SHIPPING_THRESHOLD_CENTS

  if (safeSubtotal <= 0) {
    return {
      deliveryFeeCents: 0,
      isFreeShipping: false,
      amountRemainingForFreeCents: threshold,
      progressPercent: 0,
    }
  }

  const isFreeShipping = safeSubtotal >= threshold
  const amountRemainingForFreeCents = isFreeShipping
    ? 0
    : threshold - safeSubtotal
  const progressPercent = Math.min(
    100,
    Math.round((safeSubtotal / threshold) * 100)
  )

  return {
    deliveryFeeCents: isFreeShipping ? 0 : SHIPPING_CONFIG.FLAT_FEE_CENTS,
    isFreeShipping,
    amountRemainingForFreeCents,
    progressPercent,
  }
}