/**
 * @file lib/config/shipping.ts
 * @role Pure shipping fee calculation in raw SYP integers (matching database & checkout flow).
 */

import { SHIPPING_CONFIG } from "./app_config"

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

export interface ShippingConfig {
  flatFee: number
  freeThreshold: number
}

/** يستخرج إعدادات الشحن من إعدادات المتجر، مع الأرقام الافتراضية عند غيابها. */
export function resolveShippingConfig(
  settings: Record<string, unknown>
): ShippingConfig {
  return {
    freeThreshold: Math.round(
      resolveNonNegativeNumber(
        settings["shipping.free_threshold_syp"],
        SHIPPING_CONFIG.FREE_SHIPPING_THRESHOLD
      )
    ),
    flatFee: Math.round(
      resolveNonNegativeNumber(
        settings["shipping.shipping_fees"],
        SHIPPING_CONFIG.FLAT_FEE
      )
    ),
  }
}

export function calculateShipping(
  subtotal: number,
  { freeThreshold: threshold, flatFee }: ShippingConfig
): ShippingCalculation {
  const safeSubtotal = Number.isFinite(subtotal)
    ? Math.max(0, Math.round(subtotal))
    : 0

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