/**
 * @file lib/actions/brands/errors.ts
 * @role Feature-scoped error keys, guards, and i18n translation helpers for Brands.
 */

export const BRANDS_I18N_NAMESPACE = "brands" as const

export const BRANDS_ACTION_ERRORS = new Set([
  "VALIDATION_ERROR",
  "BRAND_NOT_FOUND",
  "BRAND_SLUG_ALREADY_EXISTS",
  "CREATE_BRAND_ERROR",
  "UPDATE_BRAND_ERROR",
  "DELETE_BRAND_ERROR",
  "GET_BRANDS_ERROR",
  "UNEXPECTED_ERROR",
])

export type BrandsActionError = string

export function getBrandsActionError(error?: string | null): string {
  return error && BRANDS_ACTION_ERRORS.has(error) ? error : "UNEXPECTED_ERROR"
}

export function isBrandsActionError(
  error?: string | null
): error is BrandsActionError {
  return Boolean(error && BRANDS_ACTION_ERRORS.has(error))
}

export function getBrandsErrorTranslationKey(error?: string | null): string {
  return `${BRANDS_I18N_NAMESPACE}.errors.${getBrandsActionError(error)}`
}