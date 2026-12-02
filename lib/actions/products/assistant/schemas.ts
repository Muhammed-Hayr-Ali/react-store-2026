/**
 * Product Assistant Zod schemas and inferred input/output types.
 */
import { z } from "zod"

// ============================================================================
// Validates the user's text/context and the untrusted model draft separately.
//
// مبدأ التصميم: مخرجات النموذج غير موثوقة، لذلك لا نُفشل التحليل بسبب قيمة
// واحدة رديئة — نحوّلها إلى `null` (أي «لم يُذكر في النص») بدل رمي خطأ.
// حقول `uncertain_fields` تُخبر الواجهة بما يجب أن يؤكده المستخدم يدوياً.

/** Product assistant message size limits. */
/** One character is valid: "5" answers a stock question. */
export const PRODUCT_ASSISTANT_MESSAGE_MIN_LENGTH = 1
export const PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH = 2000

/** Same limits as the form inputs, so an applied draft is never rejected. */
export const PRODUCT_ASSISTANT_DESCRIPTION_MAX_LENGTH = 500
export const PRODUCT_ASSISTANT_META_TITLE_MAX_LENGTH = 70
export const PRODUCT_ASSISTANT_META_DESCRIPTION_MAX_LENGTH = 160
export const PRODUCT_ASSISTANT_REPLY_MAX_LENGTH = 600
export const PRODUCT_ASSISTANT_VARIANTS_MAX = 30

/** Fields the model may explicitly clear at the user's request. */
export const PRODUCT_ASSISTANT_CLEARABLE_FIELDS = [
  "name", "slug", "sku", "barcode", "image_url", "price", "compare_at_price",
  "stock_quantity", "track_inventory", "low_stock_threshold",
  "expiration_date", "description", "category_id", "brand_id",
  "new_category_name", "new_brand_name", "is_featured", "is_active",
  "meta_title", "meta_description", "variants",
] as const

export type ProductAssistantClearableField =
  (typeof PRODUCT_ASSISTANT_CLEARABLE_FIELDS)[number]

/** Maximum reference-list size passed to the model. */
export const PRODUCT_ASSISTANT_REFERENCE_LIST_MAX = 200

/** Safety limit for numeric values returned by the model. */
const PRODUCT_ASSISTANT_NUMBER_LIMIT = 1_000_000_000

const PRODUCT_ASSISTANT_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Lightweight category/brand reference passed to the model. */
const productAssistantReferenceSchema = z.object({
  id: z.string().trim().min(1),
  name: z.string().trim().min(1),
})

/** يحوّل الأرقام العربية/الفارسية إلى لاتينية قبل التحويل الرقمي */
function normalizeDigits(value: string): string {
  return value
    .replace(/[\u0660-\u0669]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x0660)
    )
    .replace(/[\u06f0-\u06f9]/g, (digit) =>
      String(digit.charCodeAt(0) - 0x06f0)
    )
}

/**
 * Turns a number written by a person into a plain `12345.67` string.
 * A comma is a thousands separator only when it groups exactly three digits
 * ("1,200", "1,200,500"); otherwise it is a decimal mark ("12,5").
 * When both "," and "." appear, the later one is the decimal mark.
 */
function normalizeNumberText(value: string): string {
  let text = normalizeDigits(value)
    .trim()
    .replace(/[\s_\u066c\u00a0']/g, "")
    .replace(/[\u066b\u060c]/g, ",")

  const lastComma = text.lastIndexOf(",")
  const lastDot = text.lastIndexOf(".")

  if (lastComma !== -1 && lastDot !== -1) {
    text =
      lastComma > lastDot
        ? text.replace(/\./g, "").replace(",", ".")
        : text.replace(/,/g, "")
  } else if (lastComma !== -1) {
    text = /^\d{1,3}(,\d{3})+$/.test(text)
      ? text.replace(/,/g, "")
      : text.replace(/,/g, ".")
  }

  return text
}

/**
 * تحويل رقمي آمن: `null` عند الغياب أو عدم الصلاحية أو القيم غير المنطقية.
 * يتعامل مع "1,200" و"1 200" و"١٢٠٠" و"12.5" و"12٫5".
 */
function toNullableNumber(
  value: string | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null

  if (typeof value === "number") {
    return (
      Number.isFinite(value) &&
      value >= 0 &&
      value <= PRODUCT_ASSISTANT_NUMBER_LIMIT
    )
      ? value
      : null
  }

  const normalized = normalizeNumberText(value)

  if (!normalized) return null

  const parsed = Number(normalized)
  return (
    Number.isFinite(parsed) &&
    parsed >= 0 &&
    parsed <= PRODUCT_ASSISTANT_NUMBER_LIMIT
  )
    ? parsed
    : null
}

/** يقبل رقماً أو نصاً أو `null`، ويعيد `number | null` */
const nullableMoney = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((value) => toNullableNumber(value))

/** كالأسعار لكن مع تقريب إلى عدد صحيح (كمّيات المخزون) */
const nullableQuantity = z
  .union([z.number(), z.string(), z.null()])
  .optional()
  .transform((value) => {
    const parsed = toNullableNumber(value)
    return parsed === null ? null : Math.round(parsed)
  })

/** تاريخ صالح بصيغة ISO، مع تحويل القيم المفقودة أو غير الصالحة إلى null */
const nullableDate = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const date = value?.trim() ?? ""
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null

    const parsed = new Date(`${date}T00:00:00.000Z`)
    return Number.isNaN(parsed.getTime()) ||
      parsed.toISOString().slice(0, 10) !== date
      ? null
      : date
  })

/** نص اختياري: يُقلَّم ويُقصّ إلى الحد الأقصى، والفراغ يصبح `null` */
const nullableText = (maxLength: number) =>
  z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      const trimmed = value?.trim() ?? ""
      return trimmed ? trimmed.slice(0, maxLength) : null
    })

const nullableBarcode = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const trimmed = value?.trim() ?? ""
    return trimmed && trimmed.length <= 128 && /^[\x20-\x7e]+$/.test(trimmed)
      ? trimmed
      : null
  })

const nullableHttpUrl = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const trimmed = value?.trim() ?? ""
    if (!trimmed || trimmed.length > 2048) return null

    try {
      const url = new URL(trimmed)
      return url.protocol === "http:" || url.protocol === "https:"
        ? trimmed
        : null
    } catch {
      return null
    }
  })

export function extractProductImageUrl(value: string): string | null {
  const candidate = value
    .match(/https?:\/\/[^\s<>"']+/i)?.[0]
    ?.replace(/[),.!?;:،؛؟。！？、]+$/u, "")

  return candidate ? nullableHttpUrl.parse(candidate) : null
}

/** معرّف UUID اختياري: أي قيمة غير صالحة تصبح `null` بدل إفشال المسودة */
const nullableUuid = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const trimmed = value?.trim() ?? ""
    return PRODUCT_ASSISTANT_UUID_PATTERN.test(trimmed)
      ? trimmed.toLowerCase()
      : null
  })

const nullableBoolean = z
  .boolean()
  .nullable()
  .optional()
  .catch(null)
  .transform((value) => value ?? null)

const nullableSku = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const normalized = value?.trim().replace(/\s+/g, "-").toUpperCase() ?? ""
    return normalized ? normalized.slice(0, 100) : null
  })

/** Latin-only URL slug. Anything unusable becomes `null`. */
const nullableSlug = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    const slug = (value ?? "")
      .trim()
      .toLowerCase()
      .replace(/[\s_]+/g, "-")
      .replace(/[^a-z0-9-]/g, "")
      .replace(/-{2,}/g, "-")
      .slice(0, 200)
      .replace(/^-+|-+$/g, "")
    return slug || null
  })

/** `{ color: "red" }`. Non-text values and empty entries are dropped. */
const variantAttributes = z
  .record(z.string(), z.unknown())
  .nullable()
  .optional()
  .catch(null)
  .transform((value) => {
    const entries = Object.entries(value ?? {})
      .map(([key, item]) => [
        key.trim().toLowerCase().slice(0, 50),
        typeof item === "string" || typeof item === "number"
          ? String(item).trim().slice(0, 100)
          : "",
      ])
      .filter(([key, item]) => key && item)
      .slice(0, 10)
    return Object.fromEntries(entries) as Record<string, string>
  })

/** Variant values the model may explicitly clear (`null` alone = unchanged). */
export const PRODUCT_ASSISTANT_VARIANT_CLEARABLE_FIELDS = [
  "name",
  "sku",
  "barcode",
  "image_url",
  "price",
  "compare_at_price",
  "stock_quantity",
  "track_inventory",
  "low_stock_threshold",
  "expiration_date",
  "is_active",
] as const

export type ProductAssistantVariantClearableField =
  (typeof PRODUCT_ASSISTANT_VARIANT_CLEARABLE_FIELDS)[number]

export const productAssistantVariantSchema = z.object({
  /** Stable id inside the conversation, used to merge edits. */
  key: nullableText(40),
  name: nullableText(255),
  attributes: variantAttributes,
  sku: nullableSku,
  barcode: nullableBarcode,
  image_url: nullableHttpUrl,
  /** `null` means "same as the product price". */
  price: nullableMoney,
  compare_at_price: nullableMoney,
  stock_quantity: nullableQuantity,
  track_inventory: nullableBoolean,
  low_stock_threshold: nullableQuantity,
  expiration_date: nullableDate,
  is_active: nullableBoolean,
  /**
   * Model-only instruction: variant values to reset to "not set". It is
   * consumed when variants are merged and never stored in the draft.
   */
  cleared_fields: z
    .array(z.unknown())
    .nullable()
    .optional()
    .catch(undefined)
    .transform((items) =>
      items
        ? items.filter((item): item is string => typeof item === "string")
        : undefined
    ),
})

export type ProductAssistantVariant = z.infer<
  typeof productAssistantVariantSchema
>

/** `null` means "unchanged". Malformed rows are dropped, not fatal. */
const nullableVariants = z
  .array(z.unknown())
  .nullable()
  .optional()
  .catch(null)
  .transform((rows) => {
    if (!rows) return null
    return rows.slice(0, PRODUCT_ASSISTANT_VARIANTS_MAX).flatMap((row) => {
      const parsed = productAssistantVariantSchema.safeParse(row)
      return parsed.success ? [parsed.data] : []
    })
  })

/** Keeps the valid strings of a model-provided list. */
const looseStringList = (maxItems: number, maxLength: number) =>
  z
    .array(z.unknown())
    .nullable()
    .optional()
    .catch([])
    .transform((items) =>
      (items ?? [])
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim().slice(0, maxLength))
        .filter(Boolean)
        .slice(0, maxItems)
    )

/**
 * المسودة المنظمة التي يعيدها النموذج. كل حقل يقابل حقلاً في `createProductSchema`،
 * وكلها تقبل `null` («لم يُذكر») حتى لا يُجبَر المستخدم على قيم مخمّنة.
 *
 * ملاحظة: `image_url` يُحوَّل إلى `default_image_url` في النموذج.
 * للحذف الصريح يستخدم النموذج `cleared_fields` لأن `null` تعني «بلا تغيير».
 */
export const productAssistantDraftSchema = z.object({
  name: nullableText(255),
  slug: nullableSlug,
  sku: nullableSku,
  barcode: nullableBarcode,
  image_url: nullableHttpUrl,
  price: nullableMoney,
  compare_at_price: nullableMoney,
  stock_quantity: nullableQuantity,
  track_inventory: nullableBoolean,
  low_stock_threshold: nullableQuantity,
  description: nullableText(PRODUCT_ASSISTANT_DESCRIPTION_MAX_LENGTH),
  category_id: nullableUuid,
  brand_id: nullableUuid,
  new_category_name: nullableText(255),
  new_category_parent_id: nullableUuid,
  new_brand_name: nullableText(255),
  is_featured: nullableBoolean,
  is_active: nullableBoolean,
  expiration_date: nullableDate,
  meta_title: nullableText(PRODUCT_ASSISTANT_META_TITLE_MAX_LENGTH),
  meta_description: nullableText(PRODUCT_ASSISTANT_META_DESCRIPTION_MAX_LENGTH),
  variants: nullableVariants,
  cleared_fields: looseStringList(30, 40),
  declined_fields: looseStringList(10, 40),
  uncertain_fields: looseStringList(20, 60),
  quick_replies: looseStringList(4, 40),
  assistant_reply: z
    .string()
    .trim()
    .min(1)
    .transform((value) => value.slice(0, PRODUCT_ASSISTANT_REPLY_MAX_LENGTH)),
  intent: z.enum(["ask", "apply", "reset", "undo"]).catch("ask"),
  next_step: z.enum(["continue", "select_category"]).catch("continue"),
})

export type ProductAssistantDraft = z.infer<typeof productAssistantDraftSchema>

/**
 * Input for the latest user message and current conversation context.
 */
export const parseProductAssistantInputSchema = z.object({
  message: z
    .string()
    .trim()
    .min(
      PRODUCT_ASSISTANT_MESSAGE_MIN_LENGTH,
      "PRODUCT_ASSISTANT_MESSAGE_REQUIRED"
    )
    .max(PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH, "VALIDATION_ERROR"),
  locale: z.enum(["ar", "en"], { message: "VALIDATION_ERROR" }),
  mode: z.enum(["create", "edit"]).default("create"),
  categories: z
    .array(productAssistantReferenceSchema)
    .max(PRODUCT_ASSISTANT_REFERENCE_LIST_MAX),
  brands: z
    .array(productAssistantReferenceSchema)
    .max(PRODUCT_ASSISTANT_REFERENCE_LIST_MAX),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z
          .string()
          .trim()
          .min(1)
          .max(PRODUCT_ASSISTANT_MESSAGE_MAX_LENGTH),
      })
    )
    .max(30)
    .optional(),
  currentDraft: productAssistantDraftSchema.partial().nullable().optional(),
  /** The product has more variants than the assistant can safely edit. */
  variantsLocked: z.boolean().optional().default(false),
})

export type ParseProductAssistantInput = z.infer<
  typeof parseProductAssistantInputSchema
>

export const resolveProductAssistantReferencesInputSchema = z.object({
  locale: z.enum(["ar", "en"]),
  new_category_name: z.string().trim().max(255).nullable().optional(),
  new_category_parent_id: nullableUuid,
  new_brand_name: z.string().trim().max(255).nullable().optional(),
})

export type ResolveProductAssistantReferencesInput = z.infer<
  typeof resolveProductAssistantReferencesInputSchema
>

