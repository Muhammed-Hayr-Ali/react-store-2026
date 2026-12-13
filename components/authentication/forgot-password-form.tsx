/**
 * @file components/authentication/forgot-password-form.tsx
 * @role Accessible password reset request form adhering to Section 12 feedback standards.
 * @inputs None (no props).
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"

import { FieldGroup } from "@/components/ui/field"
import { AuthAlert } from "./auth-alert"
import { AuthBody } from "./auth-body"
import { AuthHeader } from "./auth-header"
import { AuthSwitchLink } from "./auth-switch-link"
import { EmailField } from "./email-field"
import { ResetPasswordSuccess } from "./reset-password-success"
import { SubmitButton } from "./submit-button"

import {
  requestPasswordReset,
  requestPasswordResetSchema,
  type RequestPasswordResetInput,
} from "@/lib/actions/authentication"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import { APP_ROUTES } from "@/lib/config/app-routes"
export function ForgotPasswordForm() {
  const t = useTranslations("ForgotPassword")
  const translateActionError = useActionErrorTranslator()
  const locale = useLocale()

  // Track the request outcome and any server-side error.
  const [submittedEmail, setSubmittedEmail] = React.useState<string | null>(
    null
  )
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  // Configure email validation and the form's initial values.
  const form = useForm<RequestPasswordResetInput>({
    resolver: zodResolver(requestPasswordResetSchema),
    defaultValues: {
      email: "",
    },
  })

  const {
    formState: { isSubmitting },
  } = form

  // Send the reset request and map returned errors to the form.
  async function onSubmit(data: RequestPasswordResetInput) {
    setErrorMessage(null)
    const result = await requestPasswordReset({ ...data, locale })

    if (result.success) {
      setSubmittedEmail(data.email)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        form.setError(field as keyof RequestPasswordResetInput, {
          message: msgs[0],
        })
      })
      return
    }

    setErrorMessage(
      result.error ? translateActionError(result.error) : t("GENERIC_ERROR")
    )
  }

  // The success view brings its own header, so only one title is ever shown.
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
              disabled={isSubmitting}
            />
            <div className="pt-1">
              <SubmitButton
                pending={isSubmitting}
                label={t("SUBMIT_BUTTON")}
                pendingLabel={t("SUBMITTING_BUTTON")}
              />
            </div>
            <AuthSwitchLink
              prompt={t("ALREADY_HAVE_ACCOUNT")}
              linkText={t("Sign in")}
              href={APP_ROUTES.AUTH.LOGIN}
            />
          </FieldGroup>
        </form>
      </AuthBody>
    </>
  )
}
