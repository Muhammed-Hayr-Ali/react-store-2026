/**
 * @file lib/actions/products/assistant/draft-helpers.ts
 * @role Pure, side-effect-free helpers for the product assistant:
 *       text normalisation (Eastern-Arabic / Persian digits + whitespace)
 *       and post-parse sanitisation of the AI draft (allow-listed ids and the
 *       `check_compare_at_price_greater` database constraint).
 * @inputs `normalizeProductAssistantMessage(raw)` — user text.
 *         `sanitizeProductAssistantDraft(draft, { allowedCategoryIds, allowedBrandIds, currentDraft })` —
 *         the Zod-validated draft, reference lists, and prior conversation draft.
 * @outputs Normalised message string, or a `ProductAssistantDraft` whose ids are
 *          guaranteed to exist in the provided lists and whose
 *          `compare_at_price` never violates the database constraint, retains
 *          confirmed prior values, and receives a deterministic SKU when needed.
 *          No I/O, no environment access — safe to unit test.
 */

import {
  extractProductImageUrl,
  productAssistantDraftSchema,
  PRODUCT_ASSISTANT_CLEARABLE_FIELDS,
  PRODUCT_ASSISTANT_VARIANT_CLEARABLE_FIELDS,
  type ProductAssistantClearableField,
  type ProductAssistantVariantClearableField,
  type ProductAssistantDraft,
  type ProductAssistantVariant,
} from "./schemas"
import {
  generateDeterministicProductSku,
  generateDeterministicVariantSku,
} from "../sku"

const EASTERN_ARABIC_DIGITS = /[\u0660-\u0669]/g
const PERSIAN_DIGITS = /[\u06f0-\u06f9]/g
/** Invisible direction/display marks sometimes included in pasted text. */
const INVISIBLE_MARKS = /[\u200b-\u200f\u202a-\u202e\ufeff]/g

/** فاصل الآلاف العربي (٬) يُحذف، والفاصلة العشرية العربية (٫) تصبح نقطة */
const ARABIC_THOUSANDS = /\u066c/g
const ARABIC_DECIMAL = /\u066b/g

/**
 * Normalize user text before sending it to the model:
 *  - تحويل الأرقام العربية الشرقية (٠-٩) والفارسية (۰-۹) إلى ASCII.
 *  - إزالة علامات الاتجاه غير المرئية.
 *  - توحيد فواصل الآلاف/العشرية والأسطر والمسافات.
 */
export function normalizeProductAssistantMessage(raw: string): string {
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

export interface ProductAssistantDraftSanitizationOptions {
  /** معرّفات التصنيفات التي أُرسلت للنموذج (المسموح بها فقط) */
  allowedCategoryIds: readonly string[]
  /** معرّفات العلامات التجارية التي أُرسلت للنموذج */
  allowedBrandIds: readonly string[]
  /** المسودة السابقة التي يجب الحفاظ على قيمها ما لم يحدّثها المستخدم */
  currentDraft?: Partial<ProductAssistantDraft> | null
  latestMessage?: string
  /** `edit`: a saved product, so no SKU is generated for what already exists. */
  mode?: ProductAssistantMode
  /** Variants are read-only for the assistant: the current list is kept. */
  variantsLocked?: boolean
}

export type ProductAssistantMode = "create" | "edit"

/**
 * Edit mode: slug, SKU and SEO text of a saved product change only when the
 * user's latest message is about them. This enforces in code what the prompt
 * only asks the model to do.
 */
const EDIT_FIELD_MENTIONS = {
  slug: /slug|سلاج|رابط\s+(?:المنتج|الصفحة)|عنوان\s+الرابط/i,
  sku: /\bsku\b|رمز\s+المنتج|كود\s+المنتج|رمز\s+التخزين/i,
  seo: /\bseo\b|\bmeta\b|ميتا|سيو|محركات\s+البحث|عنوان\s+الصفحة|وصف\s+الصفحة/i,
} as const

/** Equality that ignores object key order. */
export function isSameValue(left: unknown, right: unknown): boolean {
  const stable = (value: unknown) =>
    JSON.stringify(value ?? null, (_key, item: unknown) =>
      item && typeof item === "object" && !Array.isArray(item)
        ? Object.fromEntries(
            Object.entries(item).sort(([a], [b]) => a.localeCompare(b))
          )
        : item
    )
  return stable(left) === stable(right)
}

/** Every draft field that describes the product itself. */
export const PRODUCT_ASSISTANT_VALUE_FIELDS = [
  ...PRODUCT_ASSISTANT_CLEARABLE_FIELDS,
  "new_category_parent_id",
] as const satisfies readonly (keyof ProductAssistantDraft)[]

export type ProductAssistantValueField =
  (typeof PRODUCT_ASSISTANT_VALUE_FIELDS)[number]

/**
 * The draft as the model should see it: product values and open questions
 * only. One-turn instructions (`cleared_fields`, `intent`, the last reply…)
 * are left out so the model cannot copy a stale clear request back and wipe a
 * value the user has since typed into the form.
 */
export function toProductAssistantModelContext(
  draft: Partial<ProductAssistantDraft> | null | undefined
): Record<string, unknown> | null {
  if (!draft) return null
  const turnFields = new Set([
    "cleared_fields",
    "quick_replies",
    "assistant_reply",
    "intent",
    "next_step",
  ])
  return Object.fromEntries(
    Object.entries(draft).filter(([key]) => !turnFields.has(key))
  )
}

export function createEmptyProductAssistantDraft(): ProductAssistantDraft {
  return {
    name: null,
    slug: null,
    sku: null,
    barcode: null,
    image_url: null,
    price: null,
    compare_at_price: null,
    stock_quantity: null,
    track_inventory: null,
    low_stock_threshold: null,
    description: null,
    category_id: null,
    brand_id: null,
    new_category_name: null,
    new_category_parent_id: null,
    new_brand_name: null,
    is_featured: null,
    is_active: null,
    expiration_date: null,
    meta_title: null,
    meta_description: null,
    variants: null,
    cleared_fields: [],
    declined_fields: [],
    uncertain_fields: [],
    quick_replies: [],
    assistant_reply: "-",
    intent: "ask",
    next_step: "continue",
  }
}

/** Fields whose value differs between two drafts (`null` = empty draft). */
export function diffProductAssistantDrafts(
  previous: ProductAssistantDraft | null,
  next: ProductAssistantDraft | null
): ProductAssistantValueField[] {
  return PRODUCT_ASSISTANT_VALUE_FIELDS.filter(
    (field) => !isSameValue(previous?.[field], next?.[field])
  )
}

/** Copy of `target` with the listed fields taken from `source`. */
export function copyProductAssistantFields(
  target: ProductAssistantDraft,
  source: ProductAssistantDraft,
  fields: readonly ProductAssistantValueField[]
): ProductAssistantDraft {
  const copy: Record<string, unknown> = { ...target }
  for (const field of fields) copy[field] = source[field]
  return copy as ProductAssistantDraft
}

/**
 * Keeps the real values of everything the model did not change.
 *
 * The server normalises the draft it receives (text limits, http-only images,
 * lower-case attribute keys). Without this step, those rules would silently
 * rewrite saved product data. The same schema is applied to `base` here, so a
 * value that only differs by normalisation counts as unchanged.
 */
export function preserveUnchangedValues(
  base: ProductAssistantDraft,
  result: ProductAssistantDraft
): ProductAssistantDraft {
  const baseline = productAssistantDraftSchema.parse(base)
  const unchanged = PRODUCT_ASSISTANT_VALUE_FIELDS.filter((field) =>
    isSameValue(result[field], baseline[field])
  )
  const merged = copyProductAssistantFields(result, base, unchanged)

  if (!unchanged.includes("variants") && result.variants) {
    merged.variants = result.variants.map((variant) => {
      const normalized = baseline.variants?.find(
        (item) => item.key === variant.key
      )
      const original = base.variants?.find((item) => item.key === variant.key)
      if (!normalized || !original) return variant

      const row: Record<string, unknown> = { ...variant }
      for (const key of Object.keys(variant) as (keyof typeof variant)[]) {
        if (isSameValue(variant[key], normalized[key])) row[key] = original[key]
      }
      return row as ProductAssistantVariant
    })
  }

  return merged
}

/** Human label of a variant: its name, otherwise its attribute values. */
export function getVariantLabel(
  variant: Pick<ProductAssistantVariant, "name" | "attributes">
): string {
  return variant.name ?? Object.values(variant.attributes).join(" / ")
}

export type ProductAssistantRequirement =
  | "name"
  | "price"
  | "stock_quantity"
  | "category"
  | "brand"
  | "image_url"
  | "variants"

export interface ProductAssistantReadiness {
  required: ProductAssistantRequirement[]
  missing: ProductAssistantRequirement[]
  /** Rounded 0–100. */
  progress: number
  ready: boolean
}

/**
 * Computed in code, not by the model: what is still needed before saving.
 * With variants, the product price may come from the cheapest variant and the
 * stock is tracked per variant.
 */
export function getProductAssistantReadiness(
  draft: ProductAssistantDraft | null
): ProductAssistantReadiness {
  const variants = draft?.variants ?? []
  const hasVariants = variants.length > 0
  const imageDeclined = draft?.declined_fields.includes("image_url") ?? false
  const required: ProductAssistantRequirement[] = [
    "name",
    "price",
    ...(hasVariants || draft?.track_inventory === false
      ? []
      : (["stock_quantity"] as const)),
    "category",
    "brand",
    ...(imageDeclined ? [] : (["image_url"] as const)),
    ...(hasVariants ? (["variants"] as const) : []),
  ]

  const isPresent: Record<ProductAssistantRequirement, boolean> = {
    name: Boolean(draft?.name),
    price: resolveProductPrice(draft) !== null,
    stock_quantity: (draft?.stock_quantity ?? null) !== null,
    category: Boolean(draft?.category_id || draft?.new_category_name),
    brand: Boolean(draft?.brand_id || draft?.new_brand_name),
    image_url: Boolean(draft?.image_url),
    variants: variants.every(
      (variant) =>
        (variant.price ?? draft?.price ?? null) !== null &&
        // Same rule as the preview: a variant inherits the product setting.
        ((variant.track_inventory ?? draft?.track_inventory) === false ||
          variant.stock_quantity !== null)
    ),
  }
  const missing = required.filter((item) => !isPresent[item])

  return {
    required,
    missing,
    progress: Math.round(
      ((required.length - missing.length) / required.length) * 100
    ),
    ready: missing.length === 0,
  }
}

/** Product price, falling back to the cheapest variant price. */
export function resolveProductPrice(
  draft: ProductAssistantDraft | null
): number | null {
  if (!draft) return null
  if (draft.price !== null) return draft.price
  const prices = (draft.variants ?? []).flatMap((variant) =>
    variant.price === null ? [] : [variant.price]
  )
  return prices.length ? Math.min(...prices) : null
}

function variantSignature(variant: ProductAssistantVariant): string {
  const attributes = Object.entries(variant.attributes)
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("|")
  return (attributes || variant.name || "").trim().toLowerCase()
}

/**
 * The model returns the full variant list. Each row is matched to a previous one
 * (by key, then by attributes/name) so unrepeated values are not lost.
 * Rows absent from the new list are removed.
 */
function mergeVariants(
  next: ProductAssistantVariant[],
  previous: ProductAssistantVariant[],
  productName: string | null,
  productPrice: number | null,
  uncertainFields: Set<string>,
  mode: ProductAssistantMode
): ProductAssistantVariant[] {
  const unused = new Set(previous)
  const usedKeys = new Set<string>()
  const usedSkus = new Set<string>()

  // Key matches are claimed first so a signature match cannot steal a row.
  const matches = next.map((variant) => {
    const match = variant.key
      ? [...unused].find((item) => item.key === variant.key)
      : undefined
    if (match) unused.delete(match)
    return match
  })
  next.forEach((variant, index) => {
    if (matches[index]) return
    const signature = variantSignature(variant)
    const match = signature
      ? [...unused].find((item) => variantSignature(item) === signature)
      : undefined
    if (match) unused.delete(match)
    matches[index] = match
  })

  // Keys of removed rows stay reserved, so a new row never inherits one.
  const reservedKeys = new Set(
    previous.flatMap((item) => (item.key ? [item.key] : []))
  )
  let keyCounter = 0

  return next.map((variant, index) => {
    const old = matches[index]
    let key = old?.key ?? variant.key
    if (!key || usedKeys.has(key) || (!old && reservedKeys.has(key))) {
      do {
        keyCounter += 1
        key = `v${keyCounter}`
      } while (usedKeys.has(key) || reservedKeys.has(key))
    }
    usedKeys.add(key)

    // A cleared value is reset even though `null` alone means "unchanged".
    // A new value in the same turn wins over the clear request.
    const cleared = new Set<ProductAssistantVariantClearableField>(
      (variant.cleared_fields ?? []).filter(
        (field): field is ProductAssistantVariantClearableField =>
          (
            PRODUCT_ASSISTANT_VARIANT_CLEARABLE_FIELDS as readonly string[]
          ).includes(field)
      )
    )
    const pick = <K extends ProductAssistantVariantClearableField>(
      field: K
    ): ProductAssistantVariant[K] | null =>
      variant[field] ?? (cleared.has(field) ? null : (old?.[field] ?? null))

    const merged: ProductAssistantVariant = {
      key,
      name: pick("name"),
      attributes: Object.keys(variant.attributes).length
        ? variant.attributes
        : (old?.attributes ?? {}),
      sku: pick("sku"),
      barcode: pick("barcode"),
      image_url: pick("image_url"),
      price: pick("price"),
      compare_at_price: pick("compare_at_price"),
      stock_quantity: pick("stock_quantity"),
      track_inventory: pick("track_inventory"),
      low_stock_threshold: pick("low_stock_threshold"),
      expiration_date: pick("expiration_date"),
      is_active: pick("is_active"),
      cleared_fields: undefined,
    }

    const label = getVariantLabel(merged)
    // A saved variant without a SKU stays without one, and so does a SKU the
    // user just cleared.
    const mayGenerateSku =
      (mode === "create" || !old) && !cleared.has("sku")
    if (!merged.sku && mayGenerateSku && productName && label) {
      merged.sku = generateDeterministicVariantSku(productName, label)
    }
    // A duplicate SKU would make `createProductSchema` reject the product.
    if (merged.sku) {
      if (usedSkus.has(merged.sku)) {
        merged.sku = null
        uncertainFields.add("variants")
      } else {
        usedSkus.add(merged.sku)
      }
    }

    const effectivePrice = merged.price ?? productPrice
    if (
      merged.compare_at_price !== null &&
      effectivePrice !== null &&
      merged.compare_at_price <= effectivePrice
    ) {
      merged.compare_at_price = null
      uncertainFields.add("variants")
    }

    return merged
  })
}

/**
 * Enforce draft safety before returning it to the UI:
 *  1. `category_id` / `brand_id` يجب أن يكونا ضمن القوائم المُمرَّرة، وإلا `null`.
 *  2. قيد قاعدة البيانات `check_compare_at_price_greater`:
 *     إذا كان `compare_at_price <= price` يُصفَّر السعر المقارن ويُضاف
 *     `"compare_at_price"` إلى `uncertain_fields` كي يؤكده المستخدم يدوياً.
 */
export function sanitizeProductAssistantDraft(
  draft: ProductAssistantDraft,
  {
    allowedCategoryIds,
    allowedBrandIds,
    currentDraft = null,
    latestMessage = "",
    mode = "create",
    variantsLocked = false,
  }: ProductAssistantDraftSanitizationOptions
): ProductAssistantDraft {
  if (draft.intent === "reset") {
    return {
      ...createEmptyProductAssistantDraft(),
      assistant_reply: draft.assistant_reply,
      quick_replies: draft.quick_replies,
      intent: "reset",
    }
  }

  // A cleared field must not be restored from the previous draft.
  // A new value in the same turn wins over the clear request.
  const previous: Record<string, unknown> = { ...(currentDraft ?? {}) }
  const cleared = draft.cleared_fields.filter(
    (field): field is ProductAssistantClearableField =>
      (PRODUCT_ASSISTANT_CLEARABLE_FIELDS as readonly string[]).includes(field)
  )
  for (const field of cleared) previous[field] = null
  const base = previous as Partial<ProductAssistantDraft>

  // The draft's own ids stay valid even if they are not in the reference lists.
  const allowedCategories = new Set(allowedCategoryIds)
  const allowedBrands = new Set(allowedBrandIds)
  if (currentDraft?.category_id) allowedCategories.add(currentDraft.category_id)
  if (currentDraft?.brand_id) allowedBrands.add(currentDraft.brand_id)
  const allowed = (id: string | null | undefined, list: Set<string>) =>
    id && list.has(id) ? id : null

  const editing = mode === "edit"
  const mayChangeSlug = !editing || EDIT_FIELD_MENTIONS.slug.test(latestMessage)
  const mayChangeSku = !editing || EDIT_FIELD_MENTIONS.sku.test(latestMessage)
  const mayChangeSeo = !editing || EDIT_FIELD_MENTIONS.seo.test(latestMessage)

  const name = draft.name ?? base.name ?? null
  let sku = (mayChangeSku ? draft.sku : null) ?? base.sku ?? null
  const previousAutoSku = base.name
    ? generateDeterministicProductSku(base.name)
    : null
  if (mode === "edit") {
    // Never invent or regenerate the SKU of a saved product.
  } else if (
    name &&
    base.name &&
    name !== base.name &&
    base.sku === previousAutoSku &&
    (!draft.sku || draft.sku === base.sku)
  ) {
    sku = generateDeterministicProductSku(name)
  } else if (name && !sku) {
    sku = generateDeterministicProductSku(name)
  }

  const categoryId =
    allowed(draft.category_id, allowedCategories) ??
    (draft.new_category_name
      ? null
      : allowed(base.category_id, allowedCategories))
  const brandId =
    allowed(draft.brand_id, allowedBrands) ??
    (draft.new_brand_name ? null : allowed(base.brand_id, allowedBrands))
  const newCategoryName = categoryId
    ? null
    : (draft.new_category_name ?? base.new_category_name ?? null)
  const newCategoryParentId = newCategoryName
    ? (allowed(draft.new_category_parent_id, allowedCategories) ??
      allowed(base.new_category_parent_id, allowedCategories))
    : null

  const price = draft.price ?? base.price ?? null
  let compareAtPrice = draft.compare_at_price ?? base.compare_at_price ?? null
  const uncertainFields = new Set(draft.uncertain_fields)

  if (price !== null && compareAtPrice !== null && compareAtPrice <= price) {
    compareAtPrice = null
    uncertainFields.add("compare_at_price")
  }

  // `null` or an unrequested empty list means "keep the current variants".
  const previousVariants = base.variants ?? []
  const nextVariants =
    !variantsLocked && draft.variants?.length
      ? draft.variants
      : previousVariants
  const variants = variantsLocked
    ? previousVariants.length
      ? previousVariants
      : null
    : nextVariants.length
    ? mergeVariants(
        nextVariants,
        previousVariants,
        name,
        price,
        uncertainFields,
        mode
      )
    : null

  // A pasted link is the main image unless the model gave it to a variant.
  const pastedUrl = extractProductImageUrl(latestMessage)
  const isVariantImage = Boolean(
    pastedUrl && variants?.some((variant) => variant.image_url === pastedUrl)
  )
  const hasSingleUrl = (latestMessage.match(/https?:\/\//gi)?.length ?? 0) === 1
  const modelImage =
    isVariantImage && draft.image_url === pastedUrl ? null : draft.image_url
  const imageUrl =
    (hasSingleUrl && !isVariantImage ? pastedUrl : null) ??
    modelImage ??
    base.image_url ??
    (isVariantImage ? null : pastedUrl)

  return {
    ...draft,
    name,
    slug: (mayChangeSlug ? draft.slug : null) ?? base.slug ?? null,
    sku,
    barcode: draft.barcode ?? base.barcode ?? null,
    image_url: imageUrl,
    price,
    compare_at_price: compareAtPrice,
    stock_quantity: draft.stock_quantity ?? base.stock_quantity ?? null,
    track_inventory: draft.track_inventory ?? base.track_inventory ?? null,
    low_stock_threshold:
      draft.low_stock_threshold ?? base.low_stock_threshold ?? null,
    description: draft.description ?? base.description ?? null,
    category_id: categoryId,
    brand_id: brandId,
    new_category_name: newCategoryName,
    new_category_parent_id: newCategoryParentId,
    new_brand_name: brandId
      ? null
      : (draft.new_brand_name ?? base.new_brand_name ?? null),
    is_featured: draft.is_featured ?? base.is_featured ?? null,
    is_active: draft.is_active ?? base.is_active ?? null,
    expiration_date: draft.expiration_date ?? base.expiration_date ?? null,
    meta_title:
      (mayChangeSeo ? draft.meta_title : null) ?? base.meta_title ?? null,
    meta_description:
      (mayChangeSeo ? draft.meta_description : null) ??
      base.meta_description ??
      null,
    variants,
    cleared_fields: cleared,
    uncertain_fields: [...uncertainFields],
  }
}
