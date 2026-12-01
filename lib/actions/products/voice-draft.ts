/**
 * @file lib/actions/products/voice-draft.ts
 * @role Pure, side-effect-free helpers for the Voice Product Entry pipeline:
 *       transcript normalisation (Eastern-Arabic / Persian digits + whitespace)
 *       and post-parse sanitisation of the AI draft (allow-listed ids and the
 *       `check_compare_at_price_greater` database constraint).
 * @inputs `normalizeVoiceTranscript(raw)` — raw ASR text.
 *         `sanitizeVoiceDraft(draft, { allowedCategoryIds, allowedBrandIds, currentDraft })` —
 *         the Zod-validated draft, reference lists, and prior conversation draft.
 * @outputs Normalised transcript string, or a `VoiceProductDraft` whose ids are
 *          guaranteed to exist in the provided lists and whose
 *          `compare_at_price` never violates the database constraint, retains
 *          confirmed prior values, and receives a deterministic SKU when needed.
 *          No I/O, no environment access — safe to unit test.
 */

import { extractVoiceImageUrl, type VoiceProductDraft } from "./schemas"
import { generateDeterministicProductSku } from "./sku"

const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/g
const PERSIAN_DIGITS = /[\u06f0-\u06f9]/g
/** علامات اتجاه/عرض صفرية تنتجها محوّلات الكلام إلى نص */
const INVISIBLE_MARKS = /[\u200b-\u200f\u202a-\u202e\ufeff]/g

/** فاصل الآلاف العربي (٬) يُحذف، والفاصلة العشرية العربية (٫) تصبح نقطة */
const ARABIC_THOUSANDS = /\u066c/g
const ARABIC_DECIMAL = /\u066b/g

/**
 * يطبّع النص المنسوخ قبل إرساله إلى النموذج:
 *  - تحويل الأرقام العربية الشرقية (٠-٩) والفارسية (۰-۹) إلى ASCII.
 *  - إزالة علامات الاتجاه غير المرئية.
 *  - توحيد فواصل الآلاف/العشرية والأسطر والمسافات.
 */
export function normalizeVoiceTranscript(raw: string): string {
  return raw
    .replace(EASTERN_ARABIC_DIGITS, (digit) =>
      String(digit.charCodeAt(0) - 0x0660)
    )
    .replace(PERSIAN_DIGITS, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(INVISIBLE_MARKS, "")
    .replace(ARABIC_THOUSANDS, "")
    .replace(ARABIC_DECIMAL, ".")
    .replace(/[\r\n\t]+/g, " ")
    .replace(/\s{2,}/g, " ")
    .trim()
}

const SHORT_VOICE_COMMANDS: Record<"ar" | "en", ReadonlySet<string>> = {
  ar: new Set([
    "اعتمد",
    "أعتمد",
    "موافق",
    "نعم",
    "طبق",
    "طبّق",
    "تم",
    "أعد",
    "اعد",
    "إعادة",
    "إلغاء",
    "الغاء",
    "خلص تمام نزله",
    "خلص تمام نزّله",
    "لا ابدأ من جديد",
    "ابدأ من جديد",
  ]),
  en: new Set([
    "confirm",
    "yes",
    "apply",
    "apply now",
    "approve",
    "done",
    "okay",
    "ok",
    "retry",
    "again",
    "cancel",
    "start over",
    "restart",
  ]),
} as const

/**
 * Removes Whisper's trailing punctuation only for known short voice commands.
 */
export function cleanShortVoiceCommandPunctuation(
  transcript: string,
  locale: "ar" | "en"
): string {
  if (transcript.length > 80) return transcript

  const withoutTrailingPunctuation = transcript
    .replace(/[.,!?،؛:؟…]+$/u, "")
    .trim()

  return SHORT_VOICE_COMMANDS[locale].has(
    withoutTrailingPunctuation.toLocaleLowerCase(locale)
  )
    ? withoutTrailingPunctuation
    : transcript
}

export interface VoiceDraftSanitizationOptions {
  /** معرّفات التصنيفات التي أُرسلت للنموذج (المسموح بها فقط) */
  allowedCategoryIds: readonly string[]
  /** معرّفات العلامات التجارية التي أُرسلت للنموذج */
  allowedBrandIds: readonly string[]
  /** المسودة السابقة التي يجب الحفاظ على قيمها ما لم يحدّثها المستخدم */
  currentDraft?: Partial<VoiceProductDraft> | null
  latestTranscript?: string
}

/**
 * يفرض سلامة المسودة قبل إعادتها للواجهة:
 *  1. `category_id` / `brand_id` يجب أن يكونا ضمن القوائم المُمرَّرة، وإلا `null`.
 *  2. قيد قاعدة البيانات `check_compare_at_price_greater`:
 *     إذا كان `compare_at_price <= price` يُصفَّر السعر المقارن ويُضاف
 *     `"compare_at_price"` إلى `uncertain_fields` كي يؤكده المستخدم يدوياً.
 */
export function sanitizeVoiceDraft(
  draft: VoiceProductDraft,
  {
    allowedCategoryIds,
    allowedBrandIds,
    currentDraft = null,
    latestTranscript = "",
  }: VoiceDraftSanitizationOptions
): VoiceProductDraft {
  if (draft.intent === "reset") {
    return {
      ...draft,
      name: null,
      sku: null,
      barcode: null,
      image_url: null,
      price: null,
      compare_at_price: null,
      stock_quantity: null,
      description: null,
      category_id: null,
      brand_id: null,
      new_category_name: null,
      new_brand_name: null,
      is_featured: null,
      expiration_date: null,
      uncertain_fields: [],
    }
  }

  const allowedCategories = new Set(allowedCategoryIds)
  const allowedBrands = new Set(allowedBrandIds)

  const name = draft.name ?? currentDraft?.name ?? null
  let sku = draft.sku ?? currentDraft?.sku ?? null
  const previousAutoSku = currentDraft?.name
    ? generateDeterministicProductSku(currentDraft.name)
    : null
  if (
    name &&
    currentDraft?.name &&
    name !== currentDraft.name &&
    currentDraft.sku === previousAutoSku &&
    (!draft.sku || draft.sku === currentDraft.sku)
  ) {
    sku = generateDeterministicProductSku(name)
  } else if (name && !sku) {
    sku = generateDeterministicProductSku(name)
  }

  const categoryId =
    draft.category_id && allowedCategories.has(draft.category_id)
      ? draft.category_id
      : !draft.new_category_name &&
          currentDraft?.category_id &&
          allowedCategories.has(currentDraft.category_id)
        ? currentDraft.category_id
        : null
  const brandId =
    draft.brand_id && allowedBrands.has(draft.brand_id)
      ? draft.brand_id
      : !draft.new_brand_name &&
          currentDraft?.brand_id &&
          allowedBrands.has(currentDraft.brand_id)
        ? currentDraft.brand_id
        : null
  const mergedDraft: VoiceProductDraft = {
    ...draft,
    name,
    sku,
    barcode: draft.barcode ?? currentDraft?.barcode ?? null,
    image_url:
      extractVoiceImageUrl(latestTranscript) ??
      draft.image_url ??
      currentDraft?.image_url ??
      null,
    price: draft.price ?? currentDraft?.price ?? null,
    compare_at_price:
      draft.compare_at_price ?? currentDraft?.compare_at_price ?? null,
    stock_quantity:
      draft.stock_quantity ?? currentDraft?.stock_quantity ?? null,
    description: draft.description ?? currentDraft?.description ?? null,
    category_id: categoryId,
    brand_id: brandId,
    new_category_name: categoryId
      ? null
      : draft.new_category_name ?? currentDraft?.new_category_name ?? null,
    new_brand_name: brandId
      ? null
      : draft.new_brand_name ?? currentDraft?.new_brand_name ?? null,
    is_featured: draft.is_featured ?? currentDraft?.is_featured ?? null,
    expiration_date:
      draft.expiration_date ?? currentDraft?.expiration_date ?? null,
  }

  let compareAtPrice = mergedDraft.compare_at_price
  const uncertainFields = new Set(mergedDraft.uncertain_fields)

  if (
    mergedDraft.price !== null &&
    compareAtPrice !== null &&
    compareAtPrice <= mergedDraft.price
  ) {
    compareAtPrice = null
    uncertainFields.add("compare_at_price")
  }

  return {
    ...mergedDraft,
    compare_at_price: compareAtPrice,
    uncertain_fields: [...uncertainFields],
  }
}
