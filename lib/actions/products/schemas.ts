/**
 * @file lib/actions/products/schemas.ts
 * @role Zod validation schemas for products with product-level pricing/inventory,
 *       a required default image, optional variants, and the Voice Product Entry
 *       pair (`parseVoiceProductInputSchema` for action input,
 *       `voiceProductDraftSchema` for AI output).
 * @inputs None (types/schemas/re-exports only).
 * @outputs createProductSchema, updateProductSchema, parseVoiceProductInputSchema,
 *          voiceProductDraftSchema, resolveVoiceProductReferencesInputSchema,
 *          CreateProductInput, UpdateProductInput, ParseVoiceProductInput,
 *          VoiceProductDraft, and the VOICE_* limits.
 */
import { z } from "zod"

// ============================================================================
// اللبنات الأساسية (Building Blocks)
// ============================================================================

const variantBaseSchema = z
  .object({
    sku: z.string().trim().toUpperCase().nullable().optional(),
    name: z.string().optional().or(z.literal("")),
    attributes: z.record(z.string(), z.string()).optional(),
    image_url: z.string().trim().nullable().optional(),
    barcode: z.string().trim().nullable().optional(),
    price: z.number().min(0, "PRICE_MUST_BE_POSITIVE"),
    compare_at_price: z.number().min(0).nullable().optional(),
    stock_quantity: z.number().int().min(0, "STOCK_MUST_BE_POSITIVE"),
    track_inventory: z.boolean(),
    low_stock_threshold: z.number().int().min(0),
    expiration_date: z
      .union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "INVALID_EXPIRATION_DATE"),
      ])
      .nullable()
      .optional(),
    is_active: z.boolean(),
    sort_order: z.number().int().min(0),
  })
  .refine(
    (data) => {
      if (
        data.compare_at_price !== null &&
        data.compare_at_price !== undefined &&
        !isNaN(data.compare_at_price)
      ) {
        return data.compare_at_price > data.price
      }
      return true
    },
    {
      message: "COMPARE_AT_PRICE_MUST_BE_GREATER",
      path: ["compare_at_price"],
    }
  )

// ============================================================================
// 1. النوع الأول: إنشاء منتج (Create Product)
// ============================================================================

export const createProductSchema = z
  .object({
    category_id: z.string().uuid("INVALID_CATEGORY_ID"),
    brand_id: z.string().uuid("INVALID_BRAND_ID"),
    name: z.string().min(1, "NAME_REQUIRED"),
    slug: z
      .string()
      .min(1, "SLUG_REQUIRED")
      .regex(/^[a-z0-9-]+$/, "SLUG_INVALID_FORMAT"),
    description: z.string().nullable().optional(),
    default_image_url: z.string().trim().min(1, "IMAGE_LINK_INVALID"),
    barcode: z.string().trim().nullable().optional(),
    sku: z.string().trim().toUpperCase().nullable().optional(),
    default_price: z.number().min(0).nullable().optional(),
    price: z.number().min(0, "PRICE_MUST_BE_POSITIVE"),
    compare_at_price: z.number().min(0).nullable().optional(),
    stock_quantity: z.number().int().min(0, "STOCK_MUST_BE_POSITIVE"),
    low_stock_threshold: z.number().int().min(0),
    track_inventory: z.boolean(),
    expiration_date: z
      .union([
        z.literal(""),
        z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "INVALID_EXPIRATION_DATE"),
      ])
      .nullable()
      .optional(),
    meta_title: z.string().max(70, "META_TITLE_TOO_LONG").nullable().optional(),
    meta_description: z.string().nullable().optional(),
    is_active: z.boolean(),
    is_featured: z.boolean(),
    // المتغيرات اختيارية: المنتج البسيط يُرسل مصفوفة فارغة
    variants: z.array(variantBaseSchema),
  })
  .refine(
    (data) =>
      data.compare_at_price === null ||
      data.compare_at_price === undefined ||
      data.compare_at_price > data.price,
    {
      message: "COMPARE_AT_PRICE_MUST_BE_GREATER",
      path: ["compare_at_price"],
    }
  )
  .superRefine((data, ctx) => {
    const seenSkus = new Set<string>()

    data.variants.forEach((variant, index) => {
      const normalizedSku = variant.sku?.trim().toUpperCase()
      if (!normalizedSku) return

      if (seenSkus.has(normalizedSku)) {
        ctx.addIssue({
          code: "custom",
          message: "DUPLICATE_VARIANT_SKU",
          path: ["variants", index, "sku"],
        })
      } else {
        seenSkus.add(normalizedSku)
      }
    })
  })

export type CreateProductInput = z.infer<typeof createProductSchema>

// ============================================================================
// 2. النوع الثاني: تحديث منتج (Update Product)
// ============================================================================

export const updateProductSchema = createProductSchema.extend({
  id: z.string().uuid("INVALID_ID"),
})

export type UpdateProductInput = z.infer<typeof updateProductSchema>

// ============================================================================
// 3. الإدخال الصوتي (Voice Product Entry)
// ============================================================================
// يُستخدم في خطوتين:
//   1) parseVoiceProductInputSchema  ← يتحقق من النص والسياق والقوائم المرجعية
//   2) voiceProductDraftSchema       ← يتحقق من مخرجات النموذج قبل عرضها كنموذج أولي
//
// مبدأ التصميم: مخرجات النموذج غير موثوقة، لذلك لا نُفشل التحليل بسبب قيمة
// واحدة رديئة — نحوّلها إلى `null` (أي «لم يُذكر في النص») بدل رمي خطأ.
// حقول `uncertain_fields` تُخبر الواجهة بما يجب أن يؤكده المستخدم يدوياً.

/** حد أدنى/أقصى لطول النص المنسوخ من الصوت */
export const VOICE_TRANSCRIPT_MIN_LENGTH = 2
export const VOICE_TRANSCRIPT_MAX_LENGTH = 1000

/** حد أعلى لعدد التصنيفات/العلامات المرجعية الممرّرة للنموذج */
export const VOICE_REFERENCE_LIST_MAX = 200

/** سقف أمان للقيم الرقمية القادمة من النموذج */
const VOICE_NUMBER_LIMIT = 1_000_000_000

const VOICE_UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

/** مرجع خفيف (تصنيف/علامة) يُمرَّر للنموذج ليربط الاسم بالمعرّف */
const voiceReferenceSchema = z.object({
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
 * تحويل رقمي آمن: `null` عند الغياب أو عدم الصلاحية أو القيم غير المنطقية.
 * يتعامل مع "1,200" و"1 200" و"١٢٠٠" و"12.5" و"12٫5".
 */
function toNullableNumber(
  value: string | number | null | undefined
): number | null {
  if (value === null || value === undefined) return null

  if (typeof value === "number") {
    return Number.isFinite(value) && value >= 0 && value <= VOICE_NUMBER_LIMIT
      ? value
      : null
  }

  const normalized = normalizeDigits(value)
    .trim()
    .replace(/[\s,_\u066c]/g, "")
    .replace(/[\u066b\u060c]/g, ".")

  if (!normalized) return null

  const parsed = Number(normalized)
  return Number.isFinite(parsed) && parsed >= 0 && parsed <= VOICE_NUMBER_LIMIT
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

export function extractVoiceImageUrl(value: string): string | null {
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
    return VOICE_UUID_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null
  })

/**
 * المسودة المنظمة التي يعيدها النموذج. كل حقل يقابل حقلاً في `createProductSchema`،
 * وكلها تقبل `null` («لم يُذكر») حتى لا يُجبَر المستخدم على قيم مخمّنة.
 *
 * ملاحظة: `image_url` يُحوَّل إلى `default_image_url` في النموذج؛ أما `slug`
 * و`is_active` وتفاصيل المتغيرات فتُكمَل في النموذج/الأكشن.
 */
export const voiceProductDraftSchema = z.object({
  name: nullableText(255),
  sku: z
    .union([z.string(), z.null()])
    .optional()
    .transform((value) => {
      const trimmed = value?.trim().toUpperCase() ?? ""
      return trimmed ? trimmed.slice(0, 100) : null
    }),
  barcode: nullableBarcode,
  image_url: nullableHttpUrl,
  price: nullableMoney,
  compare_at_price: nullableMoney,
  stock_quantity: nullableQuantity,
  description: nullableText(5000),
  category_id: nullableUuid,
  brand_id: nullableUuid,
  new_category_name: nullableText(255),
  new_brand_name: nullableText(255),
  is_featured: z
    .boolean()
    .nullable()
    .optional()
    .transform((value) => value ?? null),
  expiration_date: nullableDate,
  uncertain_fields: z.array(z.string().trim().min(1)).max(20).default([]),
  assistant_reply: z.string().trim().min(1).max(200),
  intent: z.enum(["ask", "apply", "reset"]),
})

export type VoiceProductDraft = z.infer<typeof voiceProductDraftSchema>

/**
 * مدخلات تحليل آخر دور صوتي وسياق المحادثة الحالية.
 */
export const parseVoiceProductInputSchema = z.object({
  transcript: z
    .string()
    .trim()
    .min(VOICE_TRANSCRIPT_MIN_LENGTH, "VOICE_TRANSCRIPT_REQUIRED")
    .max(VOICE_TRANSCRIPT_MAX_LENGTH, "VALIDATION_ERROR"),
  locale: z.enum(["ar", "en"], { message: "VALIDATION_ERROR" }),
  categories: z.array(voiceReferenceSchema).max(VOICE_REFERENCE_LIST_MAX),
  brands: z.array(voiceReferenceSchema).max(VOICE_REFERENCE_LIST_MAX),
  history: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().trim().min(1).max(VOICE_TRANSCRIPT_MAX_LENGTH),
      })
    )
    .max(30)
    .optional(),
  currentDraft: voiceProductDraftSchema.partial().nullable().optional(),
})

export type ParseVoiceProductInput = z.infer<
  typeof parseVoiceProductInputSchema
>

export const resolveVoiceProductReferencesInputSchema = z.object({
  locale: z.enum(["ar", "en"]),
  new_category_name: z.string().trim().max(255).nullable().optional(),
  new_brand_name: z.string().trim().max(255).nullable().optional(),
})

export type ResolveVoiceProductReferencesInput = z.infer<
  typeof resolveVoiceProductReferencesInputSchema
>
