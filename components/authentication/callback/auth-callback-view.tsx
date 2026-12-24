/**
 * @file components/authentication/callback/auth-callback-view.tsx
 * @role Client-side view orchestrating OAuth code exchange and displaying raw errors.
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
import { APP_ROUTES } from "@/lib/config/app-routes"

export type ResponserStatus = ProcessStatus

const SUCCESS_REDIRECT_DELAY_MS = 1200

interface AuthCallbackViewProps {
  code: string | undefined
  error: string | undefined
  errorDescription: string | undefined
}

const processedCodes = new Set<string>()
const inFlightCodes = new Set<string>()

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
  const [errorCode, setErrorCode] = React.useState<string | undefined>(() =>
    error ? error : !code ? "MISSING_AUTH_CODE" : undefined
  )
  const [rawErrorMessage, setRawErrorMessage] = React.useState<
    string | undefined
  >(() => errorDescription)

  React.useEffect(() => {
    if (error || !code) return
    if (processedCodes.has(code) || inFlightCodes.has(code)) return

    let isCancelled = false
    inFlightCodes.add(code)

    handleAuthCallback({ code })
      .then((result) => {
        if (isCancelled) return

        if (!result.success) {
          const resultWithMessage = result as typeof result & {
            message?: string
            errorDescription?: string
          }
          setErrorCode(result.error ?? "EXCHANGE_FAILED")
          setRawErrorMessage(
            resultWithMessage.errorDescription ??
              resultWithMessage.message ??
              result.error
          )
          setResponserStatus("error")
          return
        }

        processedCodes.add(code)
        setErrorCode(undefined)
        setRawErrorMessage(undefined)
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
        if (isCancelled) return
        console.error("OAuth callback failed:", err)
        const message =
          err instanceof Error ? err.message : String(err ?? "EXCHANGE_FAILED")
        setErrorCode("EXCHANGE_FAILED")
        setRawErrorMessage(message)
        setResponserStatus("error")
      })
      .finally(() => {
        inFlightCodes.delete(code)
      })

    return () => {
      isCancelled = true
    }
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
  const displayedError =
    rawErrorMessage ?? errorDescription ?? errorCode ?? error

  return (
    <AuthCallbackPanel
      status={status}
      error={error ?? errorCode}
      errorDescription={displayedError}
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
  const t = useTranslations("AuthCallback")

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
            {errorDescription ?? error ?? "EXCHANGE_FAILED"}
          </p>
          {error && errorDescription && error !== errorDescription && (
            <p className="mt-1 font-mono text-[11px] text-muted-foreground">
              {error}
            </p>
          )}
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