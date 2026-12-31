/**
 * @file lib/actions/products/assistant/provider-config.ts
 * @role Server-only configuration for the product assistant's Groq AI provider.
 */

import "server-only"

import type { ApiResult } from "@/lib/actions/types/utils"

export const PRODUCT_ASSISTANT_AI_MODELS = {
  groq: "qwen/qwen3.8-27b",
} as const

export type ProductAssistantAiProvider = "groq"

export interface ProductAssistantAiCredentials {
  provider: ProductAssistantAiProvider
  apiKey: string
  model: string
}

export interface ProductAssistantAiConfig {
  primary: ProductAssistantAiCredentials
  fallback: null
}

function readEnvValue(value: string | undefined): string | null {
  const trimmed = value?.trim()
  return trimmed ? trimmed : null
}

export function getProductAssistantAiConfig(): ApiResult<ProductAssistantAiConfig> {
  const groqKey = readEnvValue(process.env.GROQ_API_KEY)

  if (!groqKey) {
    return { success: false, error: "PRODUCT_ASSISTANT_AI_NOT_CONFIGURED" }
  }

  return {
    success: true,
    data: {
      primary: {
        provider: "groq",
        apiKey: groqKey,
        model:
          readEnvValue(process.env.GROQ_MODEL) ??
          PRODUCT_ASSISTANT_AI_MODELS.groq,
      },
      fallback: null,
    },
  }
}

export function getProductAssistantAiProviderChain(): ProductAssistantAiCredentials[] {
  const config = getProductAssistantAiConfig()
  if (!config.success) return []

  return [config.data.primary]
}