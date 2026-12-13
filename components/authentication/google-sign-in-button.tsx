/**
 * @file components/authentication/google-sign-in-button.tsx
 * @role Accessible Google OAuth action button with non-blocking transition,
 * @inputs lastLoginMethod, disabled, onLoading
 * @outputs Rendered JSX.
 *
 * localized states, and logical RTL badge positioning.
 */

"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import { signInWithGoogle } from "@/lib/actions/authentication"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { LOGIN_METHODS } from "@/lib/config/app_config"
import LastUsedBadge from "./last-used-badge"

interface GoogleSignInButtonProps {
  lastLoginMethod?: string | undefined
  disabled?: boolean
  onLoading?: (isLoading: boolean) => void
}

export function GoogleSignInButton({
  lastLoginMethod,
  disabled = false,
  onLoading,
}: GoogleSignInButtonProps) {
  const t = useTranslations("GoogleSignInButton")
  const translateActionError = useActionErrorTranslator()

  // Track the OAuth request while it is being dispatched.

  const [isLoading, setIsLoading] = React.useState<boolean>(false)

  // نفس أسلوب الـ mounted المعتمد في المشروع لتفادي Hydration والتحذيرات
  // Start Google sign-in and report unsuccessful or unexpected responses.
  const handleGoogleSignIn = async () => {
    if (onLoading) onLoading(true)
    setIsLoading(true)
    let result: Awaited<ReturnType<typeof signInWithGoogle>>
    try {
      result = await signInWithGoogle()
    } catch (error) {
      console.error("Google OAuth initiation failed:", error)
      toast.error(t("SIGN_IN_FAILED_FALLBACK"))
      if (onLoading) onLoading(false)
      setIsLoading(false)
      return
    }

    if (!result.success) {
      console.error(
        "Google OAuth initiation returned an error:",
        result.error,
        result.fieldErrors
      )
      const errorMessage = result.error
        ? translateActionError(result.error)
        : t("SIGN_IN_FAILED_FALLBACK")
      toast.error(errorMessage)
      if (onLoading) onLoading(false)
      setIsLoading(false)
      return
    }

    window.location.href = result.data.url
  }

  const isLastUsed = lastLoginMethod === LOGIN_METHODS.GOOGLE

  // Render the last-used indicator and the pending or idle button state.
  return (
    <div className="relative w-full">
      {/* Logical RTL Placement: -inset-e-2.5 */}
      {isLastUsed && <LastUsedBadge className="absolute -inset-e-2.5 -top-2.5 z-10" />}

      <Button
        type="button"
        variant="outline"
        onClick={handleGoogleSignIn}
        disabled={isLoading || disabled}
        className="relative flex h-10 w-full items-center justify-center gap-2 text-sm font-medium hover:bg-muted/50"
      >
        {isLoading ? (
          <>
            <Spinner className="size-3.5" />
            <span>{t("CONNECTING")}</span>
          </>
        ) : (
          <>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              className="size-4 shrink-0"
              aria-hidden="true"
            >
              <path
                d="M12.48 10.92v3.28h7.84c-.24 1.84-.853 3.187-1.787 4.133-1.147 1.147-2.933 2.4-6.053 2.4-4.827 0-8.6-3.893-8.6-8.72s3.773-8.72 8.6-8.72c2.6 0 4.507 1.027 5.907 2.347l2.307-2.307C18.747 1.44 16.133 0 12.48 0 5.867 0 .307 5.387.307 12s5.56 12 12.173 12c3.573 0 6.267-1.173 8.373-3.36 2.16-2.16 2.84-5.213 2.84-7.667 0-.76-.053-1.467-.173-2.053H12.48z"
                fill="currentColor"
              />
            </svg>
            <span>{t("CONTINUE_WITH_GOOGLE")}</span>
          </>
        )}
      </Button>
    </div>
  )
}
