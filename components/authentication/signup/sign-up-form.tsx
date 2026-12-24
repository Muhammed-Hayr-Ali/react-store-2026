/**
 * @file components/authentication/signup/sign-up-form.tsx
 * @role Customer registration form with unified AuthErrors translation.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useLocale, useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { Controller, useForm } from "react-hook-form"

import { ActionFieldError } from "@/components/shared/action-field-error"
import { Checkbox } from "@/components/ui/checkbox"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { IconInput } from "@/components/ui/icon-input"
import { AuthAlert } from "@/components/authentication/shared/auth-alert"
import { AuthSwitchLink } from "@/components/authentication/shared/auth-switch-link"
import { EmailField } from "@/components/authentication/shared/email-field"
import { LegalLinks } from "@/components/authentication/shared/legal-links"
import { OAuthSection } from "@/components/authentication/shared/oauth-section"
import { PasswordField } from "@/components/authentication/shared/password-field"
import { SubmitButton } from "@/components/authentication/shared/submit-button"

import {
  signUpWithPassword,
  signUpWithPasswordSchema,
  type SignUpWithPasswordInput,
} from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useAuthErrorTranslator } from "@/lib/hooks/use-auth-error-translator"

const BANNED_ROUTE = APP_ROUTES.BANNED

export function SignUpForm() {
  const t = useTranslations("SignUp")
  const translateAuthError = useAuthErrorTranslator("auth")
  const locale = useLocale()
  const router = useRouter()

  const [googleLoading, setGoogleLoading] = React.useState(false)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [agreed, setAgreed] = React.useState(false)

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

  async function onSubmit(data: SignUpWithPasswordInput) {
    setErrorMessage(null)

    let result: Awaited<ReturnType<typeof signUpWithPassword>>
    try {
      result = await signUpWithPassword({ ...data, locale })
    } catch (error) {
      console.error("Password sign-up failed:", error)
      setErrorMessage(translateAuthError("SIGN_UP_USER_ERROR"))
      return
    }

    if (result.success) {
      router.refresh()
      router.replace(APP_ROUTES.HOME)
      return
    }

    if ((result.error as string) === "ACCOUNT_BANNED") {
      router.replace(BANNED_ROUTE)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        if (msgs[0]) {
          form.setError(field as keyof SignUpWithPasswordInput, {
            message: msgs[0],
          })
        }
      })
      return
    }

    setErrorMessage(translateAuthError(result.error, "SIGN_UP_USER_ERROR"))
  }

  const isBusy = isSubmitting || googleLoading

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-4.5">
        <AuthAlert
          message={errorMessage}
          dismissLabel={t("DISMISS_ALERT_SR")}
          onDismiss={() => setErrorMessage(null)}
        />

        <OAuthSection
          dividerPosition="after"
          dividerLabel={t("OR_DIVIDER")}
          disabled={isSubmitting}
          onLoading={setGoogleLoading}
        />

        <div className="grid gap-3.5 sm:grid-cols-2">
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
                <Field data-invalid={fieldState.invalid} className="gap-1.5">
                  <FieldLabel htmlFor={name} className="sr-only">
                    {t(`${key}_LABEL`)}
                  </FieldLabel>
                  <IconInput
                    {...field}
                    id={name}
                    type="text"
                    placeholder={t(`${key}_PLACEHOLDER`)}
                    aria-invalid={fieldState.invalid}
                    autoComplete={autoComplete}
                    className="h-10 rounded-full px-4 text-xs md:text-xs"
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

        <label
          htmlFor="terms-agreement"
          className="my-0.5 flex cursor-pointer items-center justify-center gap-2 text-[11px] leading-relaxed text-muted-foreground"
        >
          <Checkbox
            id="terms-agreement"
            checked={agreed}
            onCheckedChange={(checked) => setAgreed(checked === true)}
            required
          />
          <span>
            <LegalLinks prefix={t("AGREE_PREFIX")} />
          </span>
        </label>

        <div className="pt-1">
          <SubmitButton
            pending={isSubmitting}
            disabled={googleLoading}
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
  )
}