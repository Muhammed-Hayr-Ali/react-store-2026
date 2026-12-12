/**
 * @file lib/utils/phone.ts
 * @role Formats phone numbers visually into readable groups while preserving raw digits for form submission.
 */

export function formatPhoneDisplay(value: string): string {
  const cleaned = value.replace(/[^\d+]/g, "")
  if (!cleaned) return ""

  // تنسيق الأرقام الدولية السورية: +963 9XX XXX XXX
  if (cleaned.startsWith("+963")) {
    const digits = cleaned.slice(4).replace(/\D/g, "").slice(0, 9)
    const parts = [
      digits.slice(0, 3),
      digits.slice(3, 6),
      digits.slice(6, 9),
    ].filter(Boolean)
    return ["+963", ...parts].join(" ")
  }

  // تنسيق الأرقام المحلية: 09XX XXX XXX
  if (cleaned.startsWith("09")) {
    const digits = cleaned.replace(/\D/g, "").slice(0, 10)
    const parts = [
      digits.slice(0, 4),
      digits.slice(4, 7),
      digits.slice(7, 10),
    ].filter(Boolean)
    return parts.join(" ")
  }

  // تنسيق عام لأي رقم دولي أو محلي آخر
  const hasPlus = cleaned.startsWith("+")
  const digits = cleaned.replace(/\D/g, "").slice(0, 15)
  const grouped = digits.replace(/(\d{3})(?=\d)/g, "$1 ").trim()
  return hasPlus ? `+${grouped}` : grouped
}

export function normalizePhoneInput(value: string): string {
  return value.replace(/[^\d+]/g, "")
}