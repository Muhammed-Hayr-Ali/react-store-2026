/**
 * @file components/authentication/login-form.tsx
 * @role Accessible, client-side login form adhering to Section 12 Alert feedback standards,
 * @inputs None (no props).
 * @outputs Rendered JSX.
 *
 * logical RTL layout tokens, and automated server validation binding.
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
import { AuthAlert } from "./auth-alert"
import { AuthSwitchLink } from "./auth-switch-link"
import { EmailField } from "./email-field"
import LastUsedBadge from "./last-used-badge"
import { OAuthSection } from "./oauth-section"
import { PasswordField } from "./password-field"
import { SubmitButton } from "./submit-button"

import {
  signInWithPassword,
  signInWithPasswordSchema,
  type SignInWithPasswordInput,
} from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { LOGIN_METHODS } from "@/lib/config/app_config"
import { resolveSafeRedirect } from "@/lib/actions/authentication/safe-redirect"
export function LoginForm({
  lastLoginMethod,
}: {
  lastLoginMethod?: string | undefined
}) {
  // Load translations and resolve the post-login destination.
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("LoginForm")
  const router = useRouter()
  const searchParams = useSearchParams()
  const redirectTarget = resolveSafeRedirect(searchParams.get("redirect"))

  // Track OAuth progress and authentication errors.
  const [googleLoading, setGoogleLoading] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  // Configure credential validation and initial form values.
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

  // Authenticate the user and display validation or sign-in errors.
  async function onSubmit(data: SignInWithPasswordInput) {
    setErrorMessage(null)
    let result: Awaited<ReturnType<typeof signInWithPassword>>
    try {
      result = await signInWithPassword(data)
    } catch (error) {
      console.error("Password sign-in failed:", error)
      setErrorMessage(tErrors("SIGN_IN_USER_ERROR"))
      return
    }

    if (result.success) {
      router.refresh()
      router.replace(redirectTarget)
      return
    }

    // Intercept Server Action validation errors and bind directly to form fields
    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        form.setError(field as keyof SignInWithPasswordInput, {
          message: msgs[0],
        })
      })
      return
    }

    // Handle authentication failures via persistent Section 12 Alert
    if (result.error === "INVALID_CREDENTIALS") {
      setErrorMessage(tErrors("INVALID_CREDENTIALS_ERROR"))
    } else if (result.error === "EMAIL_NOT_CONFIRMED") {
      setErrorMessage(tErrors("EMAIL_NOT_CONFIRMED_ERROR"))
    } else {
      setErrorMessage(
        result.error
          ? tErrors(getActionErrorKey(result.error))
          : tErrors("GENERIC_ERROR")
      )
    }
  }

  const isLastUsed = lastLoginMethod === LOGIN_METHODS.EMAIL
  const isBusy = isSubmitting || googleLoading

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-4">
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
              className="text-xs font-medium text-muted-foreground underline-offset-4 hover:text-primary hover:underline"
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
        <AuthSwitchLink
          prompt={t("DONT_HAVE_ACCOUNT")}
          linkText={t("Sign up")}
          href={APP_ROUTES.AUTH.SIGNUP}
        />
      </FieldGroup>
    </form>
  )
}
