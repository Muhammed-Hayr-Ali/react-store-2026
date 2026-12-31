/**
 * @file lib/actions/products/assistant/parse-draft.ts
 * @role Server Action that turns a text conversation into a structured product
 *       draft using Groq only, returning a sanitised draft without writing to DB.
 */

"use server"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import {
  getProductAssistantAiProviderChain,
  type ProductAssistantAiCredentials,
} from "./provider-config"

import { createServerClient } from "@/lib/database/supabase/server"

import { getValidationDetails } from "../../validation"
import { getProductActionError } from "../errors"
import { SUGGESTED_MARKUPS, suggestSalePrice } from "../pricing"
import { getProductAssistantErrorKey } from "./errors"
import {
  parseProductAssistantInputSchema,
  productAssistantDraftSchema,
  PRODUCT_ASSISTANT_MESSAGE_MIN_LENGTH,
  PRODUCT_ASSISTANT_REPLY_MAX_LENGTH,
  PRODUCT_ASSISTANT_REFERENCE_LIST_MAX,
  type ProductAssistantDraft,
} from "./schemas"
import {
  createEmptyProductAssistantDraft,
  findCategoryForProduct,
  normalizeProductAssistantMessage,
  sanitizeProductAssistantDraft,
  toProductAssistantModelContext,
} from "./draft-helpers"
import {
  checkRateLimit,
  isCircuitOpen,
  recordProviderFailure,
  recordProviderSuccess,
} from "./rate-limit"

const PRODUCT_ASSISTANT_TIMEOUT_MS = 20_000
const PRODUCT_ASSISTANT_TOTAL_BUDGET_MS = 30_000
const PRODUCT_ASSISTANT_MIN_ATTEMPT_MS = 3_000
const MAX_REFERENCE_ITEMS = PRODUCT_ASSISTANT_REFERENCE_LIST_MAX
const PRODUCT_ASSISTANT_MAX_OUTPUT_TOKENS = 2_000
const PROMPT_HISTORY_LIMIT = 4
const TRANSIENT_RETRY_DELAY_MS = 1_200
const LOG_MESSAGE_LIMIT = 300
const GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions"

interface ProductAssistantPrompts {
  system: string
  user: string
}

type ProductAssistantHistoryItem = {
  role: "user" | "assistant"
  content: string
}

type ProductAssistantStoreContext = {
  storeRate: number
  categories: { id: string; name: string }[]
  brands: { id: string; name: string }[]
}

class InvalidModelOutputError extends Error {}

type ClarificationField =
  | "name"
  | "price"
  | "stock_quantity"
  | "category"
  | "brand"
  | "image_url"
  | "description"
  | "compare_at_price"
  | "variants"

const CATEGORY_CHANGE_PATTERN =
  /\b(category|categories|sub-?category)\b|تصنيف|فئة|قسم|غيّر\s*التصنيف|غير\s*التصنيف|فئة\s*أخرى/i
const BRAND_CHANGE_PATTERN =
  /\b(brand|brands|manufacturer)\b|علامة|براند|ماركة|شركة/i

const I18N_CLARIFY_KEYS: Record<string, ClarificationField> = {
  CLARIFY_COMPARE_AT_PRICE: "compare_at_price",
  CLARIFY_PRICE: "price",
  SUGGEST_PRICE: "price",
  CLARIFY_STOCK: "stock_quantity",
  CLARIFY_CATEGORY_NUMBERED: "category",
  CLARIFY_CATEGORY_EMPTY: "category",
  CLARIFY_BRAND_WITH_EXAMPLE: "brand",
  CLARIFY_BRAND: "brand",
  CLARIFY_IMAGE: "image_url",
  CLARIFY_DESCRIPTION: "description",
  CLARIFY_VARIANTS: "variants",
  CLARIFY_NAME: "name",
}

function parseAssistantMessageKey(content: string): string | null {
  const match = /^i18n:([A-Z0-9_]+)/.exec(content.trim())
  return match?.[1] ?? null
}

function encodeAssistantMessageKey(
  key: string,
  params?: Record<string, string | number>
): string {
  return params ? `i18n:${key}:${JSON.stringify(params)}` : `i18n:${key}`
}

function shouldIncludeCategories(
  message: string,
  currentDraft: Partial<ProductAssistantDraft> | null | undefined
): boolean {
  if (!currentDraft?.category_id) return true
  return CATEGORY_CHANGE_PATTERN.test(message)
}

function shouldIncludeBrands(
  message: string,
  currentDraft: Partial<ProductAssistantDraft> | null | undefined
): boolean {
  if (!currentDraft?.brand_id && !currentDraft?.new_brand_name) return true
  return BRAND_CHANGE_PATTERN.test(message)
}

function compactDraftForPrompt(
  currentDraft: Partial<ProductAssistantDraft> | null | undefined
): Record<string, unknown> | null {
  const raw = toProductAssistantModelContext(currentDraft)
  if (!raw) return null
  return Object.fromEntries(
    Object.entries(raw).filter(([, v]) => {
      if (v === null || v === undefined) return false
      if (Array.isArray(v) && v.length === 0) return false
      return true
    })
  )
}

function resolveNumberedCategoryReply(
  message: string,
  history: readonly ProductAssistantHistoryItem[],
  categories: readonly { id: string; name: string }[]
): { id: string; name: string } | null {
  if (!/^\d{1,3}$/.test(message)) return null
  const lastAssistant = [...history]
    .reverse()
    .find((item) => item.role === "assistant")?.content
  if (!lastAssistant || !/(?:^|\n)\s*1[.)\-]\s+/.test(lastAssistant)) {
    return null
  }
  const index = Number(message) - 1
  if (index < 0 || index >= categories.length) return null
  return categories[index] ?? null
}

function toNumberedLines(items: readonly { name: string }[]): string {
  return items
    .slice(0, MAX_REFERENCE_ITEMS)
    .map((item, idx) => `${idx + 1}. ${item.name}`)
    .join("\n")
}

function resolveReferenceNumbers(
  raw: unknown,
  categories: readonly { id: string }[],
  brands: readonly { id: string }[]
): unknown {
  if (!raw || typeof raw !== "object") return raw
  const row = { ...(raw as Record<string, unknown>) }
  const pick = (value: unknown, list: readonly { id: string }[]) => {
    const text =
      typeof value === "number"
        ? String(value)
        : typeof value === "string"
          ? value.trim()
          : ""
    if (!/^\d{1,3}$/.test(text)) return value
    return list[Number(text) - 1]?.id ?? null
  }
  row.category_id = pick(row.category_id, categories)
  row.brand_id = pick(row.brand_id, brands)
  row.new_category_parent_id = pick(row.new_category_parent_id, categories)
  return row
}

function buildProductAssistantPrompts(
  message: string,
  locale: "ar" | "en",
  categories: readonly { id: string; name: string }[],
  brands: readonly { id: string; name: string }[],
  history: readonly ProductAssistantHistoryItem[],
  currentDraft: Partial<ProductAssistantDraft> | null | undefined,
  mode: "create" | "edit",
  variantsLocked: boolean,
  storeRate: number
): ProductAssistantPrompts {
  const includeCategories = shouldIncludeCategories(message, currentDraft)
  const includeBrands = shouldIncludeBrands(message, currentDraft)
  const compactHistory = history.slice(-PROMPT_HISTORY_LIMIT)

  const numberedCategories = includeCategories
    ? toNumberedLines(categories)
    : ""

  const system = [
    "You extract structured product draft fields into a single JSON object. Return ONLY valid JSON without markdown or prose.",
    "Keys: name, slug, sku, barcode, image_url, pricing_currency, price, compare_at_price, pack_cost, units_per_pack, stock_quantity, track_inventory, low_stock_threshold, description, category_id, brand_id, new_category_name, new_category_parent_id, new_brand_name, is_featured, is_active, expiration_date, meta_title, meta_description, variants, cleared_fields, declined_fields, uncertain_fields, quick_replies, assistant_reply, intent ('ask'|'apply'|'reset'|'undo'), next_step ('continue'|'select_category').",
    "Variant keys: key, name, attributes, sku, barcode, image_url, pricing_currency, price, compare_at_price, pack_cost, units_per_pack, stock_quantity, track_inventory, low_stock_threshold, expiration_date, is_active, cleared_fields.",
    `Rules:
- store_rate=${storeRate}. Keep known values unless changed/cleared; put cleared field names in cleared_fields. Never invent facts.
- OUTPUT SIZE: omit every key that is unknown or unchanged; always include assistant_reply and intent. If you return variants, list ALL of them, each with its key plus only changed fields.
- INVENTORY TRACKING is off by default. Set track_inventory only when the user explicitly asks to enable or disable tracking; a quantity alone never enables it. Never suggest enabling it.
- pricing_currency: use 'USD' or 'SYP' only when explicitly mentioned (e.g. دولار/USD -> 'USD', ليرة/SYP -> 'SYP'); otherwise keep existing or null.
- CATEGORY AUTO-INFERENCE: Always keep next_step='continue'. As soon as the product name is known and category_id is null, infer and select the best matching category from the numbered categories list (category_id = that item's NUMBER, an integer) based on the product name (preferring the most specific subcategory). Once category_id is set, do NOT ask about categories again unless the user explicitly asks to change it.
- NUMBERED CATEGORY FALLBACK: ONLY if no category in the list reasonably matches the product name, leave category_id=null and include a numbered list of the categories (e.g., "1. ...\\n2. ...") in assistant_reply asking the user to reply with the category number. If the user replies with a number to that list, set category_id to that number.
- Match brand strictly from the numbered brands list: brand_id = that item's NUMBER (or set new_brand_name if unmatched). category_id/brand_id already present in the draft are UUIDs: keep them unchanged unless changing.
- Evaluate math and store_rate expressions (e.g. "10/2"->5, "50 قسمة store_rate"->round(50/store_rate,2)).
- In create mode, once name is known, draft one concise description (single 'description' field) and mention briefly that it can be edited; never overwrite existing description unless asked.
- Propose slug, meta_title (<=70, product name ONLY without site/store name or '|'), meta_description (<=160) from known facts only.
- Ask missing fields in order (name, price, stock_quantity only if track_inventory is true, category if still unresolved, brand), then optional image_url once (skip/no -> add 'image_url' to declined_fields), then optional hints.
- Keep assistant_reply friendly in requested locale (<=2 short sentences, unless listing numbered categories), quick_replies 0-4 short strings. On unclear input, keep draft unchanged and ask with an example.
${mode === "edit" ? "- EDIT MODE: change only what is requested; do not alter slug/sku/seo unless asked." : ""}
${variantsLocked ? "- variants_locked=true: set variants=null." : ""}`,
  ].join("\n")

  const user = JSON.stringify({
    locale,
    ...(includeCategories ? { categories: numberedCategories } : {}),
    ...(includeBrands
      ? {
          brands: toNumberedLines(brands),
        }
      : {}),
    history: compactHistory,
    draft: compactDraftForPrompt(currentDraft),
    turn: message,
  })

  return { system, user }
}

type ProductAssistantSupabaseClient = Awaited<
  ReturnType<typeof createServerClient>
>

function firstFree(
  base: string,
  taken: ReadonlySet<string>,
  max: number
): string {
  if (!taken.has(base)) return base
  for (let n = 2; n < 1000; n += 1) {
    const suffix = `-${n}`
    const candidate = `${base.slice(0, max - suffix.length).replace(/-+$/g, "")}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
  return base
}

async function ensureUniqueProductCodes(
  supabase: ProductAssistantSupabaseClient,
  draft: ProductAssistantDraft,
  previous: Partial<ProductAssistantDraft> | null
): Promise<void> {
  const sku = draft.sku && draft.sku !== previous?.sku ? draft.sku : null
  const slug = draft.slug && draft.slug !== previous?.slug ? draft.slug : null
  if (!sku && !slug) return

  const [skuResult, slugResult] = await Promise.all([
    sku
      ? supabase.from("products").select("sku").like("sku", `${sku}%`).limit(100)
      : null,
    slug
      ? supabase
          .from("products")
          .select("slug")
          .like("slug", `${slug}%`)
          .limit(100)
      : null,
  ])

  if (sku && skuResult && !skuResult.error) {
    const taken = new Set(
      (skuResult.data ?? []).flatMap((row) => (row.sku ? [row.sku] : []))
    )
    draft.sku = firstFree(sku, taken, 100)
  }
  if (slug && slugResult && !slugResult.error) {
    const taken = new Set(
      (slugResult.data ?? []).flatMap((row) => (row.slug ? [row.slug] : []))
    )
    draft.slug = firstFree(slug, taken, 200)
  }
}

const STORE_CONTEXT_TTL_MS = 10_000
const storeContextCache = new Map<
  "ar" | "en",
  { expiresAt: number; data: ProductAssistantStoreContext }
>()

async function loadProductAssistantStoreContext(
  supabase: ProductAssistantSupabaseClient,
  locale: "ar" | "en"
): Promise<ApiResult<ProductAssistantStoreContext>> {
  const hit = storeContextCache.get(locale)
  if (hit && hit.expiresAt > Date.now()) {
    return { success: true, data: hit.data }
  }
  const result = await fetchProductAssistantStoreContext(supabase, locale)
  if (result.success) {
    storeContextCache.set(locale, {
      expiresAt: Date.now() + STORE_CONTEXT_TTL_MS,
      data: result.data,
    })
  }
  return result
}

async function fetchProductAssistantStoreContext(
  supabase: ProductAssistantSupabaseClient,
  locale: "ar" | "en"
): Promise<ApiResult<ProductAssistantStoreContext>> {
  const [rateResult, categoriesResult, brandsResult] = await Promise.all([
    supabase
      .from("exchange_rates")
      .select("store_rate")
      .eq("city", "damascus")
      .eq("currency_code", "USD")
      .eq("unit", "new")
      .order("fetched_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("categories")
      .select("id,parent_id,name,name_ar")
      .eq("is_active", true)
      .order("sort_order", { ascending: true, nullsFirst: false })
      .order("name", { ascending: true })
      .limit(MAX_REFERENCE_ITEMS),
    supabase
      .from("brands")
      .select("id,name,name_ar")
      .eq("is_active", true)
      .order("name", { ascending: true })
      .limit(MAX_REFERENCE_ITEMS),
  ])

  if (rateResult.error) {
    console.error("[parseProductAssistantDraft] Exchange-rate lookup failed", {
      code: rateResult.error.code,
      message: rateResult.error.message,
    })
    return {
      success: false,
      error: getProductAssistantErrorKey("GET_EXCHANGE_RATE_ERROR"),
    }
  }
  if (categoriesResult.error) {
    console.error("[parseProductAssistantDraft] Category lookup failed", {
      code: categoriesResult.error.code,
      message: categoriesResult.error.message,
    })
    return {
      success: false,
      error: getProductAssistantErrorKey("GET_CATEGORIES_ERROR"),
    }
  }
  if (brandsResult.error) {
    console.error("[parseProductAssistantDraft] Brand lookup failed", {
      code: brandsResult.error.code,
      message: brandsResult.error.message,
    })
    return {
      success: false,
      error: getProductAssistantErrorKey("GET_BRANDS_ERROR"),
    }
  }

  const storeRate = rateResult.data?.store_rate
  if (
    typeof storeRate !== "number" ||
    !Number.isFinite(storeRate) ||
    storeRate <= 0
  ) {
    console.error(
      "[parseProductAssistantDraft] No valid approved Damascus USD store rate"
    )
    return {
      success: false,
      error: getProductAssistantErrorKey("GET_EXCHANGE_RATE_ERROR"),
    }
  }

  const categoryRows = categoriesResult.data ?? []
  const categoryById = new Map(
    categoryRows.map((category) => [category.id, category])
  )
  const categories = categoryRows.map((category) => {
    const path: string[] = []
    const seen = new Set<string>()
    let current: (typeof categoryRows)[number] | undefined = category
    while (current && !seen.has(current.id)) {
      seen.add(current.id)
      path.unshift(
        locale === "ar" && current.name_ar ? current.name_ar : current.name
      )
      current = current.parent_id
        ? categoryById.get(current.parent_id)
        : undefined
    }
    return { id: category.id, name: path.join(" › ") }
  })

  return {
    success: true,
    data: {
      storeRate,
      categories,
      brands: (brandsResult.data ?? []).map((brand) => ({
        id: brand.id,
        name:
          locale === "ar" && brand.name_ar
            ? brand.name_ar
            : brand.name_ar
              ? `${brand.name} (${brand.name_ar})`
              : brand.name,
      })),
    },
  }
}

function isSkipReply(message: string): boolean {
  const normalized = normalizeProductAssistantMessage(message)
    .toLowerCase()
    .replace(/[.!؟?،,]+$/g, "")
    .trim()

  return new Set([
    "لا",
    "تخطي",
    "تجاهل",
    "بدون",
    "بدون صورة",
    "لا شكرا",
    "لا شكراً",
    "no",
    "skip",
    "no thanks",
    "no image",
  ]).has(normalized)
}

function wasAskedForImage(
  history: readonly ProductAssistantHistoryItem[]
): boolean {
  const lastAssistantMessage = [...history]
    .reverse()
    .find((item) => item.role === "assistant")?.content
  if (!lastAssistantMessage) return false
  const key = parseAssistantMessageKey(lastAssistantMessage)
  if (key) return key === "CLARIFY_IMAGE"
  return /\b(image|photo|picture)\b|صورة|صور|رابط الصورة/i.test(
    lastAssistantMessage
  )
}

function getClarificationField(
  draft: ProductAssistantDraft,
  history: readonly ProductAssistantHistoryItem[]
): ClarificationField {
  const lastAssistantMessage = [...history]
    .reverse()
    .find((item) => item.role === "assistant")?.content

  if (lastAssistantMessage) {
    const key = parseAssistantMessageKey(lastAssistantMessage)
    if (key && I18N_CLARIFY_KEYS[key]) {
      return I18N_CLARIFY_KEYS[key]
    }

    const lower = lastAssistantMessage.toLowerCase()
    const askedField: [ClarificationField, RegExp][] = [
      ["compare_at_price", /\b(compare.at|sale price)\b|السعر قبل الخصم/],
      ["price", /\b(price|cost)\b|السعر|سعر/],
      ["stock_quantity", /\b(stock|quantity|inventory)\b|المخزون|الكمية/],
      ["category", /\bcategory\b|التصنيف|الفئة/],
      ["brand", /\bbrand\b|العلامة التجارية|العلامة/],
      ["image_url", /\b(image|photo|picture)\b|صورة|صور/],
      ["description", /\bdescription\b|الوصف|وصف/],
      ["variants", /\bvariants?\b|المتغيرات|المقاسات|الألوان/],
      ["name", /\bproduct name\b|\bname of the product\b|اسم المنتج/],
    ]
    const match = askedField.find(([, pattern]) => pattern.test(lower))
    if (match) return match[0]
  }

  if (!draft.name) return "name"
  if (draft.price === null) return "price"
  if (
    draft.track_inventory === true &&
    draft.stock_quantity === null &&
    !draft.variants?.length
  ) {
    return "stock_quantity"
  }
  if (!draft.category_id && !draft.new_category_name) return "category"
  if (!draft.brand_id && !draft.new_brand_name) return "brand"
  if (!draft.image_url && !draft.declined_fields.includes("image_url")) {
    return "image_url"
  }
  return "price"
}

function buildClarificationReply(
  field: ClarificationField,
  context: ProductAssistantStoreContext
): string {
  switch (field) {
    case "name":
      return encodeAssistantMessageKey("CLARIFY_NAME")
    case "price":
      return encodeAssistantMessageKey("CLARIFY_PRICE")
    case "stock_quantity":
      return encodeAssistantMessageKey("CLARIFY_STOCK")
    case "category": {
      const list = context.categories
        .map((c, idx) => `${idx + 1}. ${c.name}`)
        .join("\n")
      return list
        ? encodeAssistantMessageKey("CLARIFY_CATEGORY_NUMBERED", { list })
        : encodeAssistantMessageKey("CLARIFY_CATEGORY_EMPTY")
    }
    case "brand":
      return context.brands[0]
        ? encodeAssistantMessageKey("CLARIFY_BRAND_WITH_EXAMPLE", {
            example: context.brands[0].name,
          })
        : encodeAssistantMessageKey("CLARIFY_BRAND")
    case "image_url":
      return encodeAssistantMessageKey("CLARIFY_IMAGE")
    case "description":
      return encodeAssistantMessageKey("CLARIFY_DESCRIPTION")
    case "compare_at_price":
      return encodeAssistantMessageKey("CLARIFY_COMPARE_AT_PRICE")
    case "variants":
      return encodeAssistantMessageKey("CLARIFY_VARIANTS")
  }
}

/**
 * عند معرفة تكلفة الطرد وعدد القطع دون سعر بيع، يقترح أسعاراً كردود سريعة.
 * لا يضبط السعر إلا باختيار المستخدم.
 */
function applyPriceSuggestion(
  draft: ProductAssistantDraft,
  locale: "ar" | "en"
): void {
  const { pack_cost: packCost, units_per_pack: units } = draft
  if (draft.price !== null || draft.variants?.length) return
  if (!draft.name || packCost === null || units === null) return

  const currency = draft.pricing_currency ?? "SYP"
  const prices = SUGGESTED_MARKUPS.map((markup) =>
    suggestSalePrice(packCost, units, currency, markup)
  ).filter((price): price is number => price !== null)
  if (prices.length === 0) return

  draft.assistant_reply = encodeAssistantMessageKey("SUGGEST_PRICE", {
    cost: Number((packCost / units).toFixed(2)),
    currency,
  })
  draft.quick_replies = [...new Set(prices)].map((price) =>
    locale === "ar" ? `السعر ${price}` : `price ${price}`
  )
  draft.intent = "ask"
}

function createUnclearDraft(
  currentDraft: Partial<ProductAssistantDraft> | null,
  history: readonly ProductAssistantHistoryItem[],
  context: ProductAssistantStoreContext
): ProductAssistantDraft {
  const draft = productAssistantDraftSchema.parse({
    ...createEmptyProductAssistantDraft(),
    ...currentDraft,
  })
  const field = getClarificationField(draft, history)
  return {
    ...draft,
    assistant_reply: buildClarificationReply(field, context),
    quick_replies: [],
    intent: "ask",
    next_step: "continue",
  }
}

function explicitlyRequestsDescription(message: string): boolean {
  return /\b(description|describe|write.*description|change.*description|edit.*description|update.*description)\b|الوصف|وصف(?:اً|ا)?(?:\s+جديداً|\s+جديد)?|(?:اكتب|اكتبي|عدّل|عدل|غيّر|غير|حدّث|حدث).{0,30}وصف/i.test(
    message
  )
}

function createGeneratedDescription(
  name: string,
  category: string | null,
  locale: "ar" | "en"
): string {
  if (locale === "ar") {
    return category ? `${name} من فئة ${category}.` : `اكتشف ${name}.`
  }
  return category
    ? `${name}, in the ${category} category.`
    : `Discover ${name}.`
}

function addDescriptionNotice(reply: string): string {
  const noticePrefix = encodeAssistantMessageKey("DESCRIPTION_DRAFTED_NOTICE")
  return `${noticePrefix}\n${reply}`.slice(
    0,
    PRODUCT_ASSISTANT_REPLY_MAX_LENGTH
  )
}

function isTransientError(error: unknown): boolean {
  if (!(error instanceof Error)) return false
  if (error.name === "TimeoutError" || error.name === "AbortError") {
    return true
  }
  return /\b(429|500|502|503|504)\b|fetch failed|network/i.test(error.message)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function readGroqContent(payload: unknown): string | null {
  const choices = (payload as { choices?: unknown })?.choices
  if (!Array.isArray(choices)) return null

  const first = choices[0] as { message?: { content?: unknown } } | undefined
  const content = first?.message?.content

  return typeof content === "string" && content.trim() ? content.trim() : null
}

function stripCodeFences(value: string): string {
  return value
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim()
}

function buildGroqRequest(
  credentials: ProductAssistantAiCredentials,
  prompts: ProductAssistantPrompts
): { headers: Record<string, string>; body: unknown } {
  return {
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${credentials.apiKey}`,
    },
    body: {
      model: credentials.model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      max_tokens: PRODUCT_ASSISTANT_MAX_OUTPUT_TOKENS,
      messages: [
        { role: "system", content: prompts.system },
        { role: "user", content: prompts.user },
      ],
    },
  }
}

async function requestDraftFromGroq(
  credentials: ProductAssistantAiCredentials,
  prompts: ProductAssistantPrompts,
  timeoutMs: number
): Promise<unknown> {
  const { headers, body } = buildGroqRequest(credentials, prompts)

  const response = await fetch(GROQ_CHAT_COMPLETIONS_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  })

  const rawText = await response.text()

  if (!response.ok) {
    throw new Error(
      `HTTP ${response.status}: ${rawText.slice(0, LOG_MESSAGE_LIMIT)}`
    )
  }

  let payload: unknown
  try {
    payload = JSON.parse(rawText) as unknown
  } catch {
    throw new Error("Groq returned a non-JSON HTTP body")
  }

  const content = readGroqContent(payload)
  if (!content) throw new Error("Groq returned an empty completion")

  const jsonText = stripCodeFences(content)

  try {
    return JSON.parse(jsonText) as unknown
  } catch {
    throw new InvalidModelOutputError("Model output was not valid JSON")
  }
}

function describeFailure(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") {
      return `timeout after ${PRODUCT_ASSISTANT_TIMEOUT_MS}ms`
    }
    return error.message.slice(0, LOG_MESSAGE_LIMIT)
  }

  return "unknown error"
}

export async function parseProductAssistantDraft(
  input: unknown
): Promise<ApiResult<ProductAssistantDraft>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) {
    return {
      success: false,
      error: getProductActionError(denied.error),
    } as ApiResult<ProductAssistantDraft>
  }

  const validation = parseProductAssistantInputSchema.safeParse(input)
  if (!validation.success) {
    return {
      success: false,
      error: getProductAssistantErrorKey("VALIDATION_ERROR"),
      fieldErrors: getValidationDetails(validation.error),
    }
  }

  const {
    message,
    locale,
    history = [],
    currentDraft = null,
    mode,
    variantsLocked,
  } = validation.data

  const normalizedMessage = normalizeProductAssistantMessage(message)
  if (normalizedMessage.length < PRODUCT_ASSISTANT_MESSAGE_MIN_LENGTH) {
    return {
      success: false,
      error: getProductAssistantErrorKey("PRODUCT_ASSISTANT_MESSAGE_REQUIRED"),
      fieldErrors: {
        message: ["PRODUCT_ASSISTANT_MESSAGE_REQUIRED"],
      },
    }
  }

  const current = productAssistantDraftSchema.parse({
    ...createEmptyProductAssistantDraft(),
    ...currentDraft,
  })
  if (
    isSkipReply(normalizedMessage) &&
    wasAskedForImage(history) &&
    !current.image_url
  ) {
    return {
      success: true,
      data: {
        ...current,
        declined_fields: [
          ...new Set([...current.declined_fields, "image_url"]),
        ],
        assistant_reply: encodeAssistantMessageKey(
          "IMAGE_SKIPPED_NEXT_VARIANTS"
        ),
        quick_replies: [
          encodeAssistantMessageKey("QUICK_REPLY_YES"),
          encodeAssistantMessageKey("QUICK_REPLY_NO"),
        ],
        intent: "ask",
        next_step: "continue",
      },
    }
  }

  const configuredProviders = getProductAssistantAiProviderChain()
  if (configuredProviders.length === 0) {
    return {
      success: false,
      error: getProductAssistantErrorKey(
        "PRODUCT_ASSISTANT_AI_NOT_CONFIGURED"
      ),
    }
  }

  const supabase = await createServerClient()
  const { data: authData } = await supabase.auth.getUser()
  const rate = checkRateLimit(
    `product-assistant:${authData.user?.id ?? "anonymous"}`
  )
  if (!rate.allowed) {
    return {
      success: false,
      error: getProductAssistantErrorKey("PRODUCT_ASSISTANT_RATE_LIMITED"),
    }
  }

  const storeContextResult = await loadProductAssistantStoreContext(
    supabase,
    locale
  )
  if (!storeContextResult.success) return storeContextResult
  const storeContext = storeContextResult.data

  const pickedCategory = resolveNumberedCategoryReply(
    normalizedMessage,
    history,
    storeContext.categories
  )
  if (pickedCategory) {
    const updatedDraft = sanitizeProductAssistantDraft(
      {
        ...current,
        category_id: pickedCategory.id,
        new_category_name: null,
        new_category_parent_id: null,
        next_step: "continue",
      },
      {
        allowedCategoryIds: storeContext.categories.map((c) => c.id),
        allowedBrandIds: storeContext.brands.map((b) => b.id),
        currentDraft,
        latestMessage: normalizedMessage,
        mode,
        variantsLocked,
      }
    )
    return {
      success: true,
      data: {
        ...updatedDraft,
        assistant_reply: encodeAssistantMessageKey(
          "CATEGORY_PICKED_NEXT_BRAND",
          { category: pickedCategory.name }
        ),
        quick_replies: [],
        intent: "ask",
        next_step: "continue",
      },
    }
  }

  const prompts = buildProductAssistantPrompts(
    normalizedMessage,
    locale,
    storeContext.categories,
    storeContext.brands,
    history,
    currentDraft,
    mode,
    variantsLocked,
    storeContext.storeRate
  )

  const allowedCategoryIds = storeContext.categories.map(
    (category) => category.id
  )
  const allowedBrandIds = storeContext.brands.map((brand) => brand.id)

  const startedAt = Date.now()
  const healthy = configuredProviders.filter(
    (credentials) =>
      !isCircuitOpen(`${credentials.provider}:${credentials.model}`)
  )
  const providers = healthy.length > 0 ? healthy : configuredProviders
  let hadUnusableModelOutput = false

  for (const credentials of providers) {
    const remainingMs =
      PRODUCT_ASSISTANT_TOTAL_BUDGET_MS - (Date.now() - startedAt)
    if (remainingMs < PRODUCT_ASSISTANT_MIN_ATTEMPT_MS) break

    const breakerKey = `${credentials.provider}:${credentials.model}`
    let rawDraft: unknown = null
    let attemptSucceeded = false

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const currentRemainingMs =
        PRODUCT_ASSISTANT_TOTAL_BUDGET_MS - (Date.now() - startedAt)
      if (currentRemainingMs < PRODUCT_ASSISTANT_MIN_ATTEMPT_MS) break

      try {
        rawDraft = await requestDraftFromGroq(
          credentials,
          prompts,
          Math.min(PRODUCT_ASSISTANT_TIMEOUT_MS, currentRemainingMs)
        )
        attemptSucceeded = true
        break
      } catch (error) {
        if (attempt === 0 && isTransientError(error)) {
          const waitMs = Math.min(
            TRANSIENT_RETRY_DELAY_MS,
            Math.max(0, currentRemainingMs - PRODUCT_ASSISTANT_MIN_ATTEMPT_MS)
          )
          if (waitMs >= 200) {
            await sleep(waitMs)
            continue
          }
        }

        recordProviderFailure(breakerKey)
        if (error instanceof InvalidModelOutputError) {
          hadUnusableModelOutput = true
        }
        console.error("[parseProductAssistantDraft] Groq attempt failed", {
          provider: credentials.provider,
          model: credentials.model,
          reason: describeFailure(error),
        })
        break
      }
    }

    if (!attemptSucceeded) continue

    const parsed = productAssistantDraftSchema.safeParse(
      resolveReferenceNumbers(
        rawDraft,
        storeContext.categories,
        storeContext.brands
      )
    )
    if (!parsed.success) {
      hadUnusableModelOutput = true
      console.error("[parseProductAssistantDraft] Draft failed validation", {
        provider: credentials.provider,
        issues: parsed.error.issues.map((issue) => ({
          path: issue.path.join("."),
          code: issue.code,
        })),
      })
      recordProviderFailure(breakerKey)
      continue
    }

    const draft = sanitizeProductAssistantDraft(parsed.data, {
      allowedCategoryIds,
      allowedBrandIds,
      currentDraft,
      latestMessage: normalizedMessage,
      mode,
      variantsLocked,
    })

    draft.next_step = "continue"

    if (
      mode === "create" &&
      draft.name &&
      !draft.category_id &&
      !draft.new_category_name &&
      !draft.cleared_fields.includes("category_id")
    ) {
      const found = findCategoryForProduct(
        draft.name,
        storeContext.categories
      )
      if (found) {
        draft.category_id = found.id
        // Drop the model's "pick a number" list now that one is selected.
        if (/(?:^|\n)\s*1[.)\-]\s+/.test(draft.assistant_reply)) {
          draft.assistant_reply = buildClarificationReply(
            getClarificationField(draft, []),
            storeContext
          )
        }
      }
    }

    if (mode === "create") {
      await ensureUniqueProductCodes(supabase, draft, currentDraft)
    }

    applyPriceSuggestion(draft, locale)

    const explicitlyRequestedDescription =
      explicitlyRequestsDescription(normalizedMessage)
    const previousDescription = currentDraft?.description ?? null
    if (!explicitlyRequestedDescription) {
      draft.description =
        previousDescription ?? (mode === "edit" ? null : draft.description)
    }

    const shouldDraftDescription =
      mode === "create" &&
      !explicitlyRequestedDescription &&
      !previousDescription &&
      Boolean(draft.name)
    if (shouldDraftDescription && !draft.description && draft.name) {
      const categoryName =
        draft.new_category_name ??
        storeContext.categories.find(
          (category) => category.id === draft.category_id
        )?.name ??
        null
      draft.description = createGeneratedDescription(
        draft.name,
        categoryName,
        locale
      )
    }

    const newlyGeneratedDescription =
      shouldDraftDescription &&
      !previousDescription &&
      Boolean(draft.description)

    if (
      newlyGeneratedDescription &&
      !draft.assistant_reply.includes("DESCRIPTION_DRAFTED_NOTICE")
    ) {
      draft.assistant_reply = addDescriptionNotice(draft.assistant_reply)
    }

    recordProviderSuccess(breakerKey)
    return { success: true, data: draft }
  }

  if (hadUnusableModelOutput) {
    return {
      success: true,
      data: createUnclearDraft(currentDraft, history, storeContext),
    }
  }

  return {
    success: false,
    error: getProductAssistantErrorKey("PRODUCT_ASSISTANT_PROVIDER_ERROR"),
  }
}