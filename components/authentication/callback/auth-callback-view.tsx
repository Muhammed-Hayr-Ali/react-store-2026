/**
 * @file components/authentication/callback/auth-callback-view.tsx
 * @role Client-side view orchestrating OAuth code exchange with consistent UI states and delayed success transitions.
 * @inputs code, error, errorDescription
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { Link } from "@/i18n/navigation"

import { Button } from "@/components/ui/button"
import {
  LoadingStatusAnimation,
  type ProcessStatus,
} from "@/components/shared/loading-states-animation"
import { handleAuthCallback } from "@/lib/actions/authentication"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { APP_ROUTES } from "@/lib/config/app-routes"

export type ResponserStatus = ProcessStatus

const SUCCESS_REDIRECT_DELAY_MS = 1200

interface AuthCallbackViewProps {
  code: string | undefined
  error: string | undefined
  errorDescription: string | undefined
}

// تتبع الأكواد التي تمت معالجتها على مستوى الجلسة لمنع تكرار الاستبدال في Strict Mode
const processedCodes = new Set<string>()

function AuthCallbackView({
  code,
  error,
  errorDescription,
}: AuthCallbackViewProps) {
  const router = useRouter()
  const redirectTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const [responserStatus, setResponserStatus] =
    React.useState<ResponserStatus>(() =>
      error || !code ? "error" : "loading"
    )
  const [errorMessage, setErrorMessage] = React.useState<string | undefined>(
    () => error || (!code ? "MISSING_AUTH_CODE" : undefined)
  )

  React.useEffect(() => {
    if (error || !code) return
    if (processedCodes.has(code)) return
    processedCodes.add(code)

    handleAuthCallback({ code })
      .then((result) => {
        if (!result.success) {
          setErrorMessage(result.fieldErrors?.auth?.[0] ?? result.error)
          setResponserStatus("error")
          return
        }

        setResponserStatus("success")

        if (redirectTimer.current) {
          clearTimeout(redirectTimer.current)
        }

        redirectTimer.current = setTimeout(() => {
          router.refresh()
          router.replace(APP_ROUTES.HOME)
        }, SUCCESS_REDIRECT_DELAY_MS)
      })
      .catch((err: unknown) => {
        console.error("OAuth callback failed:", err)
        setErrorMessage(
          err instanceof Error ? err.message : "EXCHANGE_FAILED"
        )
        setResponserStatus("error")
      })
  }, [code, error, router])

  React.useEffect(() => {
    return () => {
      if (redirectTimer.current) {
        clearTimeout(redirectTimer.current)
        redirectTimer.current = null
      }
    }
  }, [])

  const hasError = responserStatus === "error" || Boolean(error)
  const status: ProcessStatus = hasError ? "error" : responserStatus

  return (
    <AuthCallbackPanel
      status={status}
      error={error ?? errorMessage}
      errorDescription={errorDescription}
    />
  )
}

interface AuthCallbackPanelProps {
  status: ProcessStatus
  error?: string
  errorDescription?: string
}

function AuthCallbackPanel({
  status,
  error,
  errorDescription,
}: AuthCallbackPanelProps) {
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("AuthCallback")

  const errorKey = error ? getActionErrorKey(error) : "EXCHANGE_FAILED"

  return (
    <div
      className="flex min-h-48 w-full flex-col items-center justify-center py-6 text-center"
      aria-live="polite"
    >
      <LoadingStatusAnimation status={status} className="mb-2 size-28" />

      {status === "loading" && (
        <>
          <h1 className="text-base font-semibold text-foreground">
            {t("LOADING_TITLE")}
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("LOADING_SUBTITLE")}
          </p>
        </>
      )}

      {status === "success" && (
        <>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {t("SUCCESS_TITLE")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {t("SUCCESS_SUBTITLE")}
          </p>
        </>
      )}

      {status === "error" && (
        <>
          <h1 className="text-xl font-bold tracking-tight text-foreground">
            {t("FAILED_TITLE")}
          </h1>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {errorDescription ||
              (error === "access_denied"
                ? tErrors("ACCESS_DENIED")
                : tErrors(errorKey))}
          </p>
          <Button
            variant="outline"
            className="mt-6 h-10 w-full rounded-full text-xs font-medium"
            asChild
          >
            <Link href={APP_ROUTES.AUTH.LOGIN}>{t("RETURN_TO_LOGIN")}</Link>
          </Button>
        </>
      )}
    </div>
  )
}

function AuthCallbackLoading() {
  return <AuthCallbackPanel status="loading" />
}

function AuthCallbackSuccess() {
  return <AuthCallbackPanel status="success" />
}

function AuthCallbackError({ error }: { error?: string }) {
  return <AuthCallbackPanel status="error" error={error} />
}

export {
  AuthCallbackView,
  AuthCallbackLoading,
  AuthCallbackSuccess,
  AuthCallbackError,
}
