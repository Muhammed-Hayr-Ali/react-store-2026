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
import { Controller, useForm } from "react-hook-form"
import { MailIcon, AlertCircleIcon, XIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ActionFieldError } from "@/components/shared/action-field-error"
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field"
import { Spinner } from "@/components/ui/spinner"
import { IconInput } from "@/components/ui/icon-input"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { ResetPasswordSuccess } from "./reset-password-success"

import {
  requestPasswordReset,
  requestPasswordResetSchema,
  type RequestPasswordResetInput,
} from "@/lib/actions/authentication"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"
import Link from "next/link"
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

  // Show delivery confirmation after a successful reset request.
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

  // Render the email input, server-error alert, and submit action.
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="space-y-4">
        {/* Section 12 Form-Level Server Error Alert */}
        {errorMessage && (
          <Alert variant="destructive" className="relative pe-9">
            <AlertCircleIcon className="size-4 shrink-0" />

            <AlertDescription className="text-destructive-foreground/90 text-xs">
              {errorMessage}
            </AlertDescription>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="absolute inset-e-3 top-1.5 cursor-pointer text-muted-foreground transition-colors hover:text-foreground"
            >
              <XIcon className="size-4" />
              <span className="sr-only">{t("DISMISS_ALERT_SR")}</span>
            </button>
          </Alert>
        )}
        {/* Email Field */}
        <Controller
          name="email"
          control={form.control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="email" className="text-xs">
                {t("EMAIL_LABEL")}
              </FieldLabel>
              <IconInput
                {...field}
                id="email"
                type="email"
                placeholder={t("EMAIL_PLACEHOLDER")}
                aria-invalid={fieldState.invalid}
                autoComplete="email"
                className="h-9 text-xs"
                prefixIcon={
                  <MailIcon className="size-4 text-muted-foreground" />
                }
              />
              {fieldState.invalid && (
                <ActionFieldError errors={[fieldState.error]} />
              )}
            </Field>
          )}
        />
        {/* Submit Action */}
        <Field className="pt-1">
          <Button
            type="submit"
            disabled={isSubmitting}
            className="h-9 w-full text-xs font-medium uppercase shadow-xs"
          >
            {isSubmitting ? (
              <>
                <Spinner className="me-2 size-3.5" />
                <span>{t("SUBMITTING_BUTTON")}</span>
              </>
            ) : (
              t("SUBMIT_BUTTON")
            )}
          </Button>
        </Field>{" "}
        <Field>
          <FieldDescription className="text-center">
            {t("ALREADY_HAVE_ACCOUNT")}{" "}
            <Link href={APP_ROUTES.AUTH.LOGIN}>{t("Sign in")}</Link>
          </FieldDescription>
        </Field>
      </FieldGroup>
    </form>
  )
}
