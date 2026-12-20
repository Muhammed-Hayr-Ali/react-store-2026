/**
 * @file lib/actions/products/assistant/errors.ts
 * @role Strict feature-scoped error keys and i18n helpers for Product Assistant.
 */

import { getProductActionError, type ProductActionError } from "../errors"

export const PRODUCT_ASSISTANT_I18N_NAMESPACE = "products.assistant" as const

export const PRODUCT_ASSISTANT_ERROR_KEYS = [
  "VALIDATION_ERROR",
  "PRODUCT_ASSISTANT_MESSAGE_REQUIRED",
  "PRODUCT_ASSISTANT_AI_NOT_CONFIGURED",
  "PRODUCT_ASSISTANT_RATE_LIMITED",
  "PRODUCT_ASSISTANT_PROVIDER_ERROR",
  "GET_EXCHANGE_RATE_ERROR",
  "GET_CATEGORIES_ERROR",
  "GET_BRANDS_ERROR",
  "CREATE_CATEGORY_ERROR",
  "CREATE_BRAND_ERROR",
  "PARENT_CATEGORY_NOT_FOUND",
  "UNEXPECTED_ERROR",
] as const satisfies readonly ProductActionError[]

export type ProductAssistantErrorKey =
  (typeof PRODUCT_ASSISTANT_ERROR_KEYS)[number]

const assistantErrorSet: ReadonlySet<string> = new Set(
  PRODUCT_ASSISTANT_ERROR_KEYS
)

export function getProductAssistantErrorKey(
  error: string | null | undefined
): ProductAssistantErrorKey {
  const normalized = getProductActionError(error)
  return assistantErrorSet.has(normalized)
    ? (normalized as ProductAssistantErrorKey)
    : "UNEXPECTED_ERROR"
}

export function getProductAssistantErrorTranslationKey(
  error: string | null | undefined
): string {
  return `${PRODUCT_ASSISTANT_I18N_NAMESPACE}.errors.${getProductAssistantErrorKey(error)}`
}