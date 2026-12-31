/**
 * @file lib/config/shipping.ts
 * @role Hybrid shipping fee calculation in raw SYP integers (matching database & checkout flow).
 */

import { getSettings } from "../actions/settings/queries/getSettings"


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

function resolveNonNegativeNumber(value: unknown, fallback: number): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.max(0, value)
  }
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value)
    if (Number.isFinite(parsed)) {
      return Math.max(0, parsed)
    }
  }
  return fallback
}

export async function calculateShipping(
  subtotal: number
): Promise<ShippingCalculation> {
  const safeSubtotal = Number.isFinite(subtotal)
    ? Math.max(0, Math.round(subtotal))
    : 0

  let threshold: number = SHIPPING_CONFIG.FREE_SHIPPING_THRESHOLD
  let flatFee: number = SHIPPING_CONFIG.FLAT_FEE

  try {
    const settings = await getSettings()

    // المفاتيح كما هي في جدول store_settings؛ إن غاب أحدها نستخدم الرقم الافتراضي
    threshold = Math.round(
      resolveNonNegativeNumber(
        settings["shipping.free_threshold_syp"],
        SHIPPING_CONFIG.FREE_SHIPPING_THRESHOLD
      )
    )

    flatFee = Math.round(
      resolveNonNegativeNumber(
        settings["shipping.shipping_fees"],
        SHIPPING_CONFIG.FLAT_FEE
      )
    )
  } catch {
    // fallback to SHIPPING_CONFIG
  }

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
    deliveryFee: isFreeShipping ? 0 : flatFee,
    isFreeShipping,
    amountRemainingForFree,
    progressPercent,
  }
}