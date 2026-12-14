/**
 * @file components/authentication/reset-password/reset-password-form.tsx
 * @role Password update form verifying token credentials with Section 12 error handling.
 * @inputs token
 * @outputs Rendered JSX.
 */

"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { toast } from "sonner"

import { FieldGroup } from "@/components/ui/field"
import { AuthAlert } from "@/components/authentication/shared/auth-alert"
import { AuthSwitchLink } from "@/components/authentication/shared/auth-switch-link"
import { PasswordField } from "@/components/authentication/shared/password-field"
import { SubmitButton } from "@/components/authentication/shared/submit-button"

import { confirmPasswordReset } from "@/lib/actions/authentication"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { useActionErrorTranslator } from "@/lib/hooks/use-action-error-translator"

const clientResetSchema = z
  .object({
    password: z.string().min(6, "PASSWORD_TOO_SHORT"),
    confirmPassword: z.string().min(1, "CONFIRM_PASSWORD_REQUIRED"),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "PASSWORDS_DO_NOT_MATCH",
    path: ["confirmPassword"],
  })

type ClientResetFormValues = z.infer<typeof clientResetSchema>

interface ResetPasswordFormProps {
  token: string
}

export function ResetPasswordForm({ token }: ResetPasswordFormProps) {
  const t = useTranslations("ResetPassword")
  const translateActionError = useActionErrorTranslator()
  const router = useRouter()

  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const form = useForm<ClientResetFormValues>({
    resolver: zodResolver(clientResetSchema),
    defaultValues: {
      password: "",
      confirmPassword: "",
    },
  })

  const {
    formState: { isSubmitting },
  } = form

  async function onSubmit(data: ClientResetFormValues) {
    setErrorMessage(null)

    const result = await confirmPasswordReset({
      token,
      password: data.password,
      confirmPassword: data.confirmPassword,
    })

    if (result.success) {
      toast.success(t("PASSWORD_UPDATED_TOAST"))
      router.refresh()
      router.replace(APP_ROUTES.AUTH.LOGIN)
      return
    }

    if (result.error === "VALIDATION_ERROR" && result.fieldErrors) {
      Object.entries(result.fieldErrors).forEach(([field, msgs]) => {
        form.setError(field as keyof ClientResetFormValues, {
          message: msgs[0],
        })
      })
      return
    }

    if (result.error === "VERIFY_RESET_TOKEN_ERROR") {
      setErrorMessage(t("INVALID_OR_EXPIRED_TOKEN_ERROR"))
    } else {
      setErrorMessage(
        result.error ? translateActionError(result.error) : t("GENERIC_ERROR")
      )
    }
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="w-full">
      <FieldGroup className="gap-4.5">
        <AuthAlert
          message={errorMessage}
          dismissLabel={t("DISMISS_ALERT_SR")}
          onDismiss={() => setErrorMessage(null)}
        />
        <PasswordField
          control={form.control}
          name="password"
          label={t("PASSWORD_LABEL")}
          placeholder={t("PASSWORD_PLACEHOLDER")}
          autoComplete="new-password"
          showLabel={t("SHOW_PASSWORD_SR")}
          hideLabel={t("HIDE_PASSWORD_SR")}
          disabled={isSubmitting}
        />
        <PasswordField
          control={form.control}
          name="confirmPassword"
          label={t("CONFIRM_PASSWORD_LABEL")}
          placeholder={t("PASSWORD_PLACEHOLDER")}
          autoComplete="new-password"
          showLabel={t("SHOW_PASSWORD_SR")}
          hideLabel={t("HIDE_PASSWORD_SR")}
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
  )
}
