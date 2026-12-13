/**
 * @file components/authentication/sign-up-form.tsx
 * @role Customer registration form with client validation,
 * @inputs None (no props).
 * @outputs Rendered JSX.
 *
 * inline field bindings, and Section 12 destructive alert management.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"

import { ActionFieldError } from "@/components/shared/action-field-error"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { IconInput } from "@/components/ui/icon-input"
import { AuthAlert } from "./auth-alert"
import { AuthSwitchLink } from "./auth-switch-link"
import { EmailField } from "./email-field"
import { OAuthSection } from "./oauth-section"
import { PasswordField } from "./password-field"
import { SubmitButton } from "./submit-button"

import {
  signUpWithPassword,
  signUpWithPasswordSchema,
  type SignUpWithPasswordInput,
} from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { getActionErrorKey } from "@/lib/actions/error-keys"
export function SignUpForm() {
  // Load translations and navigation for the registration flow.
  const tErrors = useTranslations("ActionErrors")
  const t = useTranslations("SignUp")
  const locale = useLocale()
  const router = useRouter()

  // Track OAuth progress and server-side errors.
  const [googleLoading, setGoogleLoading] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  // Configure registration validation and initial form values.
  const form = useForm<SignUpWithPasswordInput>({
    resolver: zodResolver(signUpWithPasswordSchema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
    },
  })

  const {
    formState: { isSubmitting, errors },
  } = form

  // Create the account and display field or account-level errors.
  async function onSubmit(data: SignUpWithPasswordInput) {
    setErrorMessage(null)
    const result = await signUpWithPassword({ ...data, locale })

    if (result.success) {
      router.refresh()
      router.replace(APP_ROUTES.HOME)
      return
    }

    // Intercept Server Action validation errors and bind directly to form fields
    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        form.setError(field as keyof SignUpWithPasswordInput, {
          message: msgs[0],
        })
      })
      return
    }

    // Handle duplicate account errors via Section 12 Alert
    if (result.error === "EMAIL_ALREADY_EXISTS") {
      setErrorMessage(tErrors("EMAIL_ALREADY_EXISTS_ERROR"))
    } else {
      setErrorMessage(
        result.error
          ? tErrors(getActionErrorKey(result.error))
          : tErrors("GENERIC_ERROR")
      )
    }
  }

  const isBusy = isSubmitting || googleLoading

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-4">
        <AuthAlert
          message={errorMessage}
          dismissLabel={t("DISMISS_ALERT_SR")}
          onDismiss={() => setErrorMessage(null)}
        />
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
          {(
            [
              ["firstName", "FIRST_NAME", "given-name"],
              ["lastName", "LAST_NAME", "family-name"],
            ] as const
          ).map(([name, key, autoComplete]) => (
            <Controller
              key={name}
              name={name}
              control={form.control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={name}>{t(`${key}_LABEL`)}</FieldLabel>
                  <IconInput
                    {...field}
                    id={name}
                    type="text"
                    placeholder={t(`${key}_PLACEHOLDER`)}
                    aria-invalid={fieldState.invalid}
                    autoComplete={autoComplete}
                    className="h-10"
                    disabled={isBusy}
                  />
                  {fieldState.invalid && (
                    <ActionFieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          ))}
        </div>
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
          autoComplete="new-password"
          showLabel={t("SHOW_PASSWORD_SR")}
          hideLabel={t("HIDE_PASSWORD_SR")}
          disabled={isBusy}
        />
        {errors.root && (
          <ActionFieldError errors={[{ message: errors.root.message }]} />
        )}
        <div className="pt-1">
          <SubmitButton
            pending={isSubmitting}
            disabled={googleLoading}
            label={t("SUBMIT_BUTTON")}
            pendingLabel={t("SUBMITTING_BUTTON")}
          />
        </div>
        <OAuthSection
          dividerLabel={t("OR_DIVIDER")}
          disabled={isSubmitting}
          onLoading={setGoogleLoading}
        />
        <AuthSwitchLink
          prompt={t("ALREADY_HAVE_ACCOUNT")}
          linkText={t("Sign in")}
          href={APP_ROUTES.AUTH.LOGIN}
        />
      </FieldGroup>
    </form>
  )
}
