/** قراءة مصفوفة العبارات من t.raw بأمان */
export function toPhraseList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is string => typeof item === "string" && item.trim() !== ""
  )
}

/** توحيد النص للمطابقة: حالة الأحرف والتشكيل وأشكال الألف والياء والتاء المربوطة */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
}

export function filterSuggestions(phrases: string[], query: string): string[] {
  const needle = normalizeSearchText(query)
  const unique = Array.from(new Set(phrases))
  if (!needle) return unique
  return unique.filter((phrase) => normalizeSearchText(phrase).includes(needle))
}
