// lib/actions/authentication/auth_error_keys.ts

export const AUTH_ERROR_KEYS = [
  "VALIDATION_ERROR",
  "INVALID_CREDENTIALS",
  "EMAIL_NOT_CONFIRMED",
  "EMAIL_ALREADY_EXISTS",
  "SIGN_IN_USER_ERROR",
  "SIGN_UP_USER_ERROR",
  "SIGN_IN_GOOGLE_ERROR",
  "SIGN_OUT_USER_ERROR",
  "EXCHANGE_OAUTH_CODE_ERROR",
  "HANDLE_OAUTH_CALLBACK_ERROR",
  "VERIFY_RESET_TOKEN_ERROR",
  "UPDATE_USER_PASSWORD_ERROR",
  "CONFIRM_PASSWORD_RESET_ERROR",
  "CREATE_RESET_TOKEN_ERROR",
  "REQUEST_PASSWORD_RESET_ERROR",
  "CHECK_ACTIVE_CODES_ERROR",
  "OTP_RATE_LIMIT_EXCEEDED",
  "INVALID_OR_EXPIRED_OTP",
  "OTP_LOCKED",
  "MARK_TOKEN_USED_ERROR",
  "INVALID_OTP_CODE",
  "ACCESS_DENIED",
  "MISSING_AUTH_CODE",
  "EXCHANGE_FAILED",
  "GENERIC_ERROR",
] as const

export type AuthErrorKey = (typeof AUTH_ERROR_KEYS)[number]

// Alias للتوافق مع باقي وحدات التطبيق
export type ActionErrorKey = AuthErrorKey

export function isActionErrorKey(value: unknown): value is ActionErrorKey {
  return (
    typeof value === "string" &&
    (AUTH_ERROR_KEYS as readonly string[]).includes(value)
  )
}

export function getActionErrorKey(
  value: unknown,
  fallback: ActionErrorKey = "GENERIC_ERROR"
): ActionErrorKey {
  return isActionErrorKey(value) ? value : fallback
}