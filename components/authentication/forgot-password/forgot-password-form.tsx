
/**
 * @file components/authentication/forgot-password/forgot-password-form.tsx
 * @role Accessible password reset request form with unified AuthErrors translation.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { FieldGroup } from "@/components/ui/field"
import { AuthAlert } from "@/components/authentication/shared/auth-alert"
import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"
import { AuthSwitchLink } from "@/components/authentication/shared/auth-switch-link"
import { EmailField } from "@/components/authentication/shared/email-field"
import { ResetPasswordSuccess } from "./reset-password-success"
import { SubmitButton } from "@/components/authentication/shared/submit-button"

import {
  requestPasswordReset,
  requestPasswordResetSchema,
  type RequestPasswordResetInput,
} from "@/lib/actions/authentication"
import { useAuthErrorTranslator } from "@/lib/hooks/use-auth-error-translator"
import { APP_ROUTES } from "@/lib/config/app-routes"

export function ForgotPasswordForm() {
  const t = useTranslations("ForgotPassword")
  const translateAuthError = useAuthErrorTranslator("reset")
  const locale = useLocale()

  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(
    null
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const form = useForm<RequestPasswordResetInput>({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: {
      email: "",
    },
  })

  const {
    formState: { isSubmitting },
  } = form

  async function onSubmit(data: RequestPasswordResetInput) {
    setErrorMessage(null)

    let result: Awaited<ReturnType<typeof requestPasswordReset>>
    try {
      result = await requestPasswordReset({ ...data, locale })
    } catch (error) {
      console.error("Password reset request failed:", error)
      setErrorMessage(translateAuthError("REQUEST_PASSWORD_RESET_ERROR"))
      return
    }

    if (result.success) {
      setSubmittedEmail(data.email)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        if (msgs[0]) {
          form.setError(field as keyof RequestPasswordResetInput, {
            message: msgs[0],
          })
        }
      })
      return
    }

    setErrorMessage(
      translateAuthError(result.error, "REQUEST_PASSWORD_RESET_ERROR")
    )
  }

  if (submittedEmail) {
    return (
      <ResetPasswordSuccess
        email={submittedEmail}
        onRetry={() => {
          setSubmittedEmail(null)
          form.reset()
        }}
      />
    )
  }

  return (
    <>
      <AuthHeader title={t("TITLE")} description={t("SUBTITLE")} />
      <AuthBody>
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
              disabled={isSubmitting}
            />
            <div className="pt-1">
              <SubmitButton
                pending={isSubmitting}
                label={t("SUBMIT_BUTTON")}
                pendingLabel={t("SUBMITTING_BUTTON")}
              />
            </div>
            <div className="pt-1">
              <AuthSwitchLink
                prompt={t("ALREADY_HAVE_ACCOUNT")}
                linkText={t("Sign in")}
                href={APP_ROUTES.AUTH.LOGIN}
              />
            </div>
          </FieldGroup>
        </form>
      </AuthBody>
    </>
  )
}
