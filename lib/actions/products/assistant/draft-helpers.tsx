/**
 * @file lib/actions/products/assistant/draft-helpers.ts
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
const INVISIBLE_MARKS = /[\u200b-\u200f\u202a-\u202e\ufeff]/g
const ARABIC_THOUSANDS = /\u066c/g
const ARABIC_DECIMAL = /\u066b/g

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
  allowedCategoryIds: readonly string[]
  allowedBrandIds: readonly string[]
  currentDraft?: Partial<ProductAssistantDraft> | null
  latestMessage?: string
  mode?: ProductAssistantMode
  variantsLocked?: boolean
}

export type ProductAssistantMode = "create" | "edit"

const EDIT_FIELD_MENTIONS = {
  slug: /slug|سلاج|رابط\s+(?:المنتج|الصفحة)|عنوان\s+الرابط/i,
  sku: /\bsku\b|رمز\s+المنتج|كود\s+المنتج|رمز\s+التخزين/i,
  seo: /\bseo\b|\bmeta\b|ميتا|سيو|محركات\s+البحث|عنوان\s+الصفحة|وصف\s+الصفحة/i,
} as const

const TRACKING_TARGET =
  /(?:تتبع|متابعة|مراقبة)\s*(?:ال)?(?:مخزون|كمية|كميات)|track(?:ing)?\s+(?:the\s+)?(?:inventory|stock|quantity)|(?:inventory|stock)\s+tracking/i
const TRACKING_OFF =
  /(?:بدون|بلا|دون|لا\s|ما\s|عدم|عطل|تعطيل|اوقف|أوقف|ايقاف|إيقاف|الغ|ألغ|إلغ)|\b(?:no|not|don'?t|without|disable|stop|off)\b/i

/**
 * Inventory tracking is opt-in: only an explicit request in the user's own
 * words changes it. Returns `null` when the message does not mention it.
 */
export function detectTrackingRequest(message: string): boolean | null {
  const text = message.replace(/[\u064b-\u065f\u0640]/g, "")
  const target = TRACKING_TARGET.exec(text)
  if (!target) return null
  // Only the words just before the phrase (and "off" after it) can negate it.
  const before = text.slice(Math.max(0, target.index - 20), target.index)
  const after = text.slice(target.index + target[0].length).slice(0, 5)
  return !(TRACKING_OFF.test(before) || /^\s*off\b/i.test(after))
}

function toSearchWords(text: string): string[] {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .split(/[^\p{L}\p{N}]+/u)
    .map((word) => word.replace(/^(?:و?ال|لل)(?=.{2})/, ""))
    .map((word) => word.replace(/^([a-z]{3,})s$/, "$1"))
    .filter((word) => word.length > 1)
}

/**
 * Fallback search when the model picks no category. A category matches when all
 * words of its own name (the last path segment) appear in the product name.
 * Returns `null` on no match or a tie, so it never guesses between two.
 */
export function findCategoryForProduct<T extends { name: string }>(
  productName: string,
  categories: readonly T[]
): T | null {
  const productWords = new Set(toSearchWords(productName))
  let best: T | null = null
  let bestScore = 0
  let tied = false

  for (const category of categories) {
    const path = category.name.split("›")
    const words = toSearchWords(path[path.length - 1])
    if (!words.length || !words.every((word) => productWords.has(word))) {
      continue
    }
    // More matched words win, then the deeper (more specific) category.
    const score = words.length * 100 + path.length
    if (score > bestScore) {
      best = category
      bestScore = score
      tied = false
    } else if (score === bestScore) {
      tied = true
    }
  }

  return tied ? null : best
}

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

export const PRODUCT_ASSISTANT_VALUE_FIELDS = [
  ...PRODUCT_ASSISTANT_CLEARABLE_FIELDS,
  "new_category_parent_id",
] as const satisfies readonly (keyof ProductAssistantDraft)[]

export type ProductAssistantValueField =
  (typeof PRODUCT_ASSISTANT_VALUE_FIELDS)[number]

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
    pricing_currency: null,
    price: null,
    compare_at_price: null,
    pack_cost: null,
    units_per_pack: null,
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

export function diffProductAssistantDrafts(
  previous: ProductAssistantDraft | null,
  next: ProductAssistantDraft | null
): ProductAssistantValueField[] {
  return PRODUCT_ASSISTANT_VALUE_FIELDS.filter(
    (field) => !isSameValue(previous?.[field], next?.[field])
  )
}

export function copyProductAssistantFields(
  target: ProductAssistantDraft,
  source: ProductAssistantDraft,
  fields: readonly ProductAssistantValueField[]
): ProductAssistantDraft {
  const copy: Record<string, unknown> = { ...target }
  for (const field of fields) copy[field] = source[field]
  return copy as ProductAssistantDraft
}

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
  progress: number
  ready: boolean
}

export function getProductAssistantReadiness(
  draft: ProductAssistantDraft | null
): ProductAssistantReadiness {
  const variants = draft?.variants ?? []
  const hasVariants = variants.length > 0
  const imageDeclined = draft?.declined_fields.includes("image_url") ?? false
  const required: ProductAssistantRequirement[] = [
    "name",
    "price",
    ...(!hasVariants && draft?.track_inventory === true
      ? (["stock_quantity"] as const)
      : []),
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
        ((variant.track_inventory ?? draft?.track_inventory) !== true ||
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

function mergeVariants(
  next: ProductAssistantVariant[],
  previous: ProductAssistantVariant[],
  productName: string | null,
  productPrice: number | null,
  uncertainFields: Set<string>,
  mode: ProductAssistantMode,
  trackingRequest: boolean | null
): ProductAssistantVariant[] {
  const unused = new Set(previous)
  const usedKeys = new Set<string>()
  const usedSkus = new Set<string>()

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
      pricing_currency: pick("pricing_currency"),
      price: pick("price"),
      compare_at_price: pick("compare_at_price"),
      pack_cost: pick("pack_cost"),
      units_per_pack: pick("units_per_pack"),
      stock_quantity: pick("stock_quantity"),
      track_inventory:
        trackingRequest === null
          ? cleared.has("track_inventory")
            ? null
            : (old?.track_inventory ?? null)
          : trackingRequest && (variant.track_inventory ?? true),
      low_stock_threshold: pick("low_stock_threshold"),
      expiration_date: pick("expiration_date"),
      is_active: pick("is_active"),
      cleared_fields: undefined,
    }

    const label = getVariantLabel(merged)
    const mayGenerateSku = (mode === "create" || !old) && !cleared.has("sku")
    if (!merged.sku && mayGenerateSku && productName && label) {
      merged.sku = generateDeterministicVariantSku(productName, label)
    }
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

function normalizeMetaTitle(
  title: string | null | undefined,
  fallbackProductName?: string | null
): string | null {
  const source = title?.trim() || ""
  if (!source) {
    return fallbackProductName ? fallbackProductName.trim().slice(0, 70) : null
  }
  const withoutSuffix = source
    .split(/\s*(?:\||–|—|\/|:)\s*|\s+-\s+/)[0]
    ?.trim()
  if (withoutSuffix) return withoutSuffix.slice(0, 70)
  return fallbackProductName ? fallbackProductName.trim().slice(0, 70) : null
}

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

  const previous: Record<string, unknown> = { ...(currentDraft ?? {}) }
  const cleared = draft.cleared_fields.filter(
    (field): field is ProductAssistantClearableField =>
      (PRODUCT_ASSISTANT_CLEARABLE_FIELDS as readonly string[]).includes(field)
  )
  for (const field of cleared) previous[field] = null
  const base = previous as Partial<ProductAssistantDraft>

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
    // Keep saved product SKU unless explicitly requested.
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

  const pricingCurrency =
    draft.pricing_currency ?? base.pricing_currency ?? null
  const price = draft.price ?? base.price ?? null
  let compareAtPrice = draft.compare_at_price ?? base.compare_at_price ?? null
  const uncertainFields = new Set(draft.uncertain_fields)

  if (price !== null && compareAtPrice !== null && compareAtPrice <= price) {
    compareAtPrice = null
    uncertainFields.add("compare_at_price")
  }

  const trackingRequest = detectTrackingRequest(latestMessage)
  const trackInventory =
    trackingRequest === null
      ? (base.track_inventory ?? null)
      : trackingRequest && (draft.track_inventory ?? true)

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
          mode,
          trackingRequest
        )
      : null

  const pastedUrl = extractProductImageUrl(latestMessage)
  const isVariantImage = Boolean(
    pastedUrl && variants?.some((variant) => variant.image_url === pastedUrl)
  )
  const hasSingleUrl =
    (latestMessage.match(/(?:https?:\/\/|\/)[^\s<>"']+/gi)?.length ?? 0) === 1
  const modelImage =
    isVariantImage && draft.image_url === pastedUrl ? null : draft.image_url
  const imageUrl =
    (hasSingleUrl && !isVariantImage ? pastedUrl : null) ??
    modelImage ??
    base.image_url ??
    (isVariantImage ? null : pastedUrl)

  const declinedFields = [
    ...new Set([
      ...(currentDraft?.declined_fields ?? []),
      ...draft.declined_fields.filter((field) => field === "image_url"),
    ]),
  ]

  const rawMetaTitle =
    (mayChangeSeo ? draft.meta_title : null) ?? base.meta_title ?? null
  const metaTitle = mayChangeSeo
    ? normalizeMetaTitle(rawMetaTitle, name)
    : (base.meta_title ?? null)

  return {
    ...draft,
    name,
    slug: (mayChangeSlug ? draft.slug : null) ?? base.slug ?? null,
    sku,
    barcode: draft.barcode ?? base.barcode ?? null,
    image_url: imageUrl,
    pricing_currency: pricingCurrency,
    price,
    compare_at_price: compareAtPrice,
    pack_cost: draft.pack_cost ?? base.pack_cost ?? null,
    units_per_pack: draft.units_per_pack ?? base.units_per_pack ?? null,
    stock_quantity: draft.stock_quantity ?? base.stock_quantity ?? null,
    track_inventory: trackInventory,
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
    meta_title: metaTitle,
    meta_description:
      (mayChangeSeo ? draft.meta_description : null) ??
      base.meta_description ??
      null,
    variants,
    cleared_fields: cleared,
    declined_fields: declinedFields,
    uncertain_fields: [...uncertainFields],
  }
}