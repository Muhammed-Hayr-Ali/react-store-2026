/**
 * @file components/authentication/login/login-form.tsx
 * @role Accessible, client-side login form adhering to unified AuthErrors translation.
 */

"use client"

import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { ActionFieldError } from "@/components/shared/action-field-error"
import { FieldGroup } from "@/components/ui/field"
import { Link } from "@/i18n/navigation"
import { AuthAlert } from "@/components/authentication/shared/auth-alert"
import { AuthSwitchLink } from "@/components/authentication/shared/auth-switch-link"
import { EmailField } from "@/components/authentication/shared/email-field"
import LastUsedBadge from "@/components/authentication/shared/last-used-badge"
import { LegalLinks } from "@/components/authentication/shared/legal-links"
import { OAuthSection } from "@/components/authentication/shared/oauth-section"
import { PasswordField } from "@/components/authentication/shared/password-field"
import { SubmitButton } from "@/components/authentication/shared/submit-button"

import {
  signInWithPassword,
  signInWithPasswordSchema,
  type SignInWithPasswordInput,
} from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { LOGIN_METHODS } from "@/lib/config/app_config"
import { resolveSafeRedirect } from "@/lib/actions/authentication/safe-redirect"
import { useAuthErrorTranslator } from "@/lib/hooks/use-auth-error-translator"

export function LoginForm({
  lastLoginMethod,
}: {
  lastLoginMethod?: string | undefined
}) {
  const t = useTranslations("LoginForm")
  const translateAuthError = useAuthErrorTranslator("auth")
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTarget = resolveSafeRedirect(searchParams.get("redirect"))

  const [googleLoading, setGoogleLoading] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const form = useForm<SignInWithPasswordInput>({
    resolver: zodResolver(signInWithPasswordSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  })

  const {
    formState: { isSubmitting, errors },
  } = form

  async function onSubmit(data: SignInWithPasswordInput) {
    setErrorMessage(null)

    let result: Awaited<ReturnType<typeof signInWithPassword>>
    try {
      result = await signInWithPassword(data)
    } catch (error) {
      console.error("Password sign-in failed:", error)
      setErrorMessage(translateAuthError("SIGN_IN_USER_ERROR"))
      return
    }

    if (result.success) {
      router.refresh()
      router.replace(redirectTarget)
      return
    }

    const normalizedError = String(result.error ?? "").toLowerCase()
    if (
      normalizedError === "account_banned" ||
      normalizedError === "user_banned" ||
      normalizedError.includes("user is banned")
    ) {
      router.replace(APP_ROUTES.BANNED)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        if (msgs[0]) {
          form.setError(field as keyof SignInWithPasswordInput, {
            message: msgs[0],
          })
        }
      })
      return
    }

    setErrorMessage(translateAuthError(result.error, "SIGN_IN_USER_ERROR"))
  }

  const isLastUsed = lastLoginMethod === LOGIN_METHODS.EMAIL
  const isBusy = isSubmitting || googleLoading

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-4.5">
        <AuthAlert
          message={errorMessage}
          dismissLabel={t("DISMISS_ALERT_SR")}
          onDismiss={() => setErrorMessage(null)}
        />
        <EmailField
          control={form.control}
          name="email"
          label={t("EMAIL_LABEL")}
          placeholder={t("EMAIL_PLACEHOLDER")}
          disabled={isBusy}
        />
        <PasswordField
          control={form.control}
          name="password"
          label={t("PASSWORD_LABEL")}
          placeholder={t("PASSWORD_PLACEHOLDER")}
          autoComplete="current-password"
          showLabel={t("SHOW_PASSWORD_SR")}
          hideLabel={t("HIDE_PASSWORD_SR")}
          disabled={isBusy}
          labelAction={
            <Link
              href={APP_ROUTES.AUTH.FORGOT_PASSWORD}
              className="text-[11px] font-semibold text-foreground underline-offset-4 hover:underline"
            >
              {t("FORGOT_PASSWORD_LINK")}
            </Link>
          }
        />
        {errors.root && (
          <ActionFieldError errors={[{ message: errors.root.message }]} />
        )}
        <div className="relative w-full pt-1">
          {isLastUsed && (
            <LastUsedBadge className="absolute -inset-e-2.5 -top-1.5 z-10" />
          )}
          <SubmitButton
            pending={isSubmitting}
            disabled={googleLoading}
            label={t("SIGN_IN_BUTTON")}
            pendingLabel={t("SIGN_IN_SUBMITTING")}
          />
        </div>
        <OAuthSection
          dividerLabel={t("OR_DIVIDER")}
          lastLoginMethod={lastLoginMethod}
          disabled={isSubmitting}
          onLoading={setGoogleLoading}
        />
        <p className="text-center text-[11px] leading-relaxed text-muted-foreground">
          <LegalLinks />
        </p>
        <div className="pt-1">
          <AuthSwitchLink
            prompt={t("DONT_HAVE_ACCOUNT")}
            linkText={t("Sign up")}
            href={APP_ROUTES.AUTH.SIGNUP}
          />
        </div>
      </FieldGroup>
    </form>
  )
}