/**
 * @file lib/actions/products/assistant/provider-config.ts
 * @role Server-only configuration for the product assistant's AI provider chain.
 *       Credentials are read lazily and never reach clients.
 * @inputs `process.env.GROQ_API_KEY` (primary), `process.env.GEMINI_API_KEY`
 *         and `process.env.OPENROUTER_API_KEY` (fallbacks), optional model overrides.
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
  geminiFallback: "gemini-3.8-flash",
  openRouter: "google/gemini-2.0-flash",
} as const

export type ProductAssistantAiProvider = "groq" | "gemini" | "openrouter"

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
 * - Groq أساسي دائماً إن وُجد مفتاحه.
 * - Gemini وOpenRouter احتياطيان، ويُستخدم أحدهما أساسياً عند غياب Groq.
 * - غياب جميع المفاتيح ⇒ `PRODUCT_ASSISTANT_AI_NOT_CONFIGURED`.
 */
export function getProductAssistantAiConfig(): ApiResult<ProductAssistantAiConfig> {
  const groqKey = readKey(process.env.GROQ_API_KEY)
  const geminiKey = readKey(process.env.GEMINI_API_KEY)
  const openRouterKey = readKey(process.env.OPENROUTER_API_KEY)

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

  const openRouter: ProductAssistantAiCredentials | null = openRouterKey
    ? {
        provider: "openrouter",
        apiKey: openRouterKey,
        model: readModel(
          process.env.OPENROUTER_MODEL,
          PRODUCT_ASSISTANT_AI_MODELS.openRouter
        ),
      }
    : null

  if (groq) {
    return {
      success: true,
      data: { primary: groq, fallback: gemini ?? openRouter },
    }
  }

  if (gemini) {
    return {
      success: true,
      data: { primary: gemini, fallback: openRouter },
    }
  }

  if (openRouter) {
    return {
      success: true,
      data: { primary: openRouter, fallback: null },
    }
  }

  return { success: false, error: "PRODUCT_ASSISTANT_AI_NOT_CONFIGURED" }
}

/**
 * تعيد سلسلة محاولات المزوّدين بالترتيب: Groq، ثم Gemini، ثم OpenRouter
 * عند إعداد مفاتيحهم. يمكن ضبط نموذج Gemini احتياطي عبر البيئة.
 */
export function getProductAssistantAiProviderChain(): ProductAssistantAiCredentials[] {
  const config = getProductAssistantAiConfig()
  if (!config.success) return []

  const chain: ProductAssistantAiCredentials[] = [config.data.primary]

  if (config.data.fallback) {
    chain.push(config.data.fallback)
  }

  const openRouterKey = readKey(process.env.OPENROUTER_API_KEY)
  if (
    openRouterKey &&
    config.data.primary.provider !== "openrouter" &&
    config.data.fallback?.provider !== "openrouter"
  ) {
    chain.push({
      provider: "openrouter",
      apiKey: openRouterKey,
      model: readModel(
        process.env.OPENROUTER_MODEL,
        PRODUCT_ASSISTANT_AI_MODELS.openRouter
      ),
    })
  }

  const geminiCredentials =
    config.data.primary.provider === "gemini"
      ? config.data.primary
      : config.data.fallback?.provider === "gemini"
        ? config.data.fallback
        : null

  if (geminiCredentials) {
    const secondaryModel = readModel(
      process.env.GEMINI_FALLBACK_MODEL,
      process.env.GEMINI_MODEL || PRODUCT_ASSISTANT_AI_MODELS.geminiFallback
    )
    if (
      !chain.some(
        (credentials) =>
          credentials.provider === "gemini" &&
          credentials.model === secondaryModel
      )
    ) {
      chain.push({
        provider: "gemini",
        apiKey: geminiCredentials.apiKey,
        model: secondaryModel,
      })
    }
  }

  return chain
}