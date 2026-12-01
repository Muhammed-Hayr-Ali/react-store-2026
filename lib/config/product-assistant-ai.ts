/**
 * @file lib/config/product-assistant-ai.ts
 * @role Server-only configuration for the product assistant's Groq/Gemini LLM chain.
 *       Credentials are read lazily and never reach clients.
 * @inputs `process.env.GROQ_API_KEY` (primary), `process.env.GEMINI_API_KEY`
 *         (fallback), optional `GROQ_MODEL` / `GEMINI_MODEL` /
 *         `GEMINI_FALLBACK_MODEL` overrides.
 * @outputs `getProductAssistantAiConfig()` → `ApiResult<ProductAssistantAiConfig>` where `data` is
 *          `{ primary, fallback }` credentials (each `{ provider, apiKey, model }`),
 *          or `PRODUCT_ASSISTANT_AI_NOT_CONFIGURED` when no key is present.
 *          `getProductAssistantAiProviderChain()` → ordered provider attempts.
 *          `PRODUCT_ASSISTANT_AI_MODELS` → the default model ids.
 *
 * @note Never import this module from a Client Component. `server-only` makes
 *       that a build error instead of a silent credential leak.
 */

import "server-only"

import type { ApiResult } from "@/lib/actions/types/utils"

/** المعرّفات الافتراضية للنماذج. يمكن تجاوزها عبر متغيرات البيئة. */
export const PRODUCT_ASSISTANT_AI_MODELS = {
  groq: "qwen/qwen3.8-27b",
  gemini: "gemini-3.8-flash",
  geminiFallback: "gemini-3.5-flash-lite",
} as const

export type ProductAssistantAiProvider = "groq" | "gemini"
/** بيانات اعتماد مزوّد واحد بعد التحقق من وجود المفتاح. */
export interface ProductAssistantAiCredentials {
  provider: ProductAssistantAiProvider
  apiKey: string
  model: string
}

/** المزوّد الأساسي والمزوّد الاحتياطي (إن وُجد). */
export interface ProductAssistantAiConfig {
  primary: ProductAssistantAiCredentials
  fallback: ProductAssistantAiCredentials | null
}

function readKey(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

function readModel(value: string | undefined, fallbackModel: string): string {
  const trimmed = value?.trim()
  return trimmed ? trimmed : fallbackModel
}

/**
 * يجمع إعدادات المزوّدين من متغيرات البيئة.
 *
 * - Groq أساسي دائماً إن وُجد مفتاحه.
 * - Gemini احتياطي، ويُستخدم أساسياً فقط إذا غاب مفتاح Groq.
 * - غياب المفتاحين معاً ⇒ `PRODUCT_ASSISTANT_AI_NOT_CONFIGURED` (فشل مغلق، دون رمي استثناء).
 */
export function getProductAssistantAiConfig(): ApiResult<ProductAssistantAiConfig> {
  const groqKey = readKey(process.env.GROQ_API_KEY)
  const geminiKey = readKey(process.env.GEMINI_API_KEY)

  const groq: ProductAssistantAiCredentials | null = groqKey
    ? {
        provider: "groq",
        apiKey: groqKey,
        model: readModel(process.env.GROQ_MODEL, PRODUCT_ASSISTANT_AI_MODELS.groq),
      }
    : null

  const gemini: ProductAssistantAiCredentials | null = geminiKey
    ? {
        provider: "gemini",
        apiKey: geminiKey,
        model: readModel(
          process.env.GEMINI_MODEL,
          PRODUCT_ASSISTANT_AI_MODELS.gemini
        ),
      }
    : null

  if (groq) {
    return { success: true, data: { primary: groq, fallback: gemini } }
  }

  // لا مفتاح Groq: يعمل Gemini كأساسي بلا احتياطي
  if (gemini) {
    return { success: true, data: { primary: gemini, fallback: null } }
  }

  return { success: false, error: "PRODUCT_ASSISTANT_AI_NOT_CONFIGURED" }
}

/**
 * تعيد سلسلة محاولات المزوّدين بالترتيب:
 * 1. Groq الأساسي (`qwen/qwen3.8-27b`)
 * 2. Gemini الاحتياطي (`gemini-3.8-flash`)
 * 3. Gemini الاحتياطي الخفيف (`gemini-3.5-flash-lite`)
 */
export function getProductAssistantAiProviderChain(): ProductAssistantAiCredentials[] {
  const config = getProductAssistantAiConfig()
  if (!config.success) return []

  const chain: ProductAssistantAiCredentials[] = [config.data.primary]

  if (config.data.fallback) {
    chain.push(config.data.fallback)

    if (config.data.fallback.provider === "gemini") {
      const secondaryModel = readModel(
        process.env.GEMINI_FALLBACK_MODEL,
        PRODUCT_ASSISTANT_AI_MODELS.geminiFallback
      )
      if (secondaryModel !== config.data.fallback.model) {
        chain.push({
          provider: "gemini",
          apiKey: config.data.fallback.apiKey,
          model: secondaryModel,
        })
      }
    }
  } else if (config.data.primary.provider === "gemini") {
    const secondaryModel = readModel(
      process.env.GEMINI_FALLBACK_MODEL,
      PRODUCT_ASSISTANT_AI_MODELS.geminiFallback
    )
    if (secondaryModel !== config.data.primary.model) {
      chain.push({
        provider: "gemini",
        apiKey: config.data.primary.apiKey,
        model: secondaryModel,
      })
    }
  }

  return chain
}
