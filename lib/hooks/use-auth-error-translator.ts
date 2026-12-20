"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"

import {
  getActionErrorKey,
  type ActionErrorKey,
} from "@/lib/actions/authentication/auth_error_keys"

type AuthErrorContext = "auth" | "otp" | "oauth" | "reset"

const CONTEXT_FALLBACKS: Record<AuthErrorContext, ActionErrorKey> = {
  auth: "SIGN_IN_USER_ERROR",
  otp: "INVALID_OR_EXPIRED_OTP",
  oauth: "EXCHANGE_FAILED",
  reset: "CONFIRM_PASSWORD_RESET_ERROR",
}

export function useAuthErrorTranslator(
  defaultContext: AuthErrorContext = "auth"
) {
  const t = useTranslations("AuthErrors")

  return useCallback(
    (
      error: unknown,
      fallback: ActionErrorKey = CONTEXT_FALLBACKS[defaultContext]
    ): string => {
      return t(getActionErrorKey(error, fallback))
    },
    [t, defaultContext]
  )
}