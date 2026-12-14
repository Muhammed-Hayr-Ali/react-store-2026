/**
 * @file components/authentication/forgot-password/reset-password-success.tsx
 * @role Confirmation view after the reset email is sent.
 */

"use client"

import { useTranslations } from "next-intl"
import { ArrowLeftIcon, CircleCheckIcon, ClockIcon, MailIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Link } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"
import { AuthBody } from "@/components/authentication/shared/auth-body"
import { AuthHeader } from "@/components/authentication/shared/auth-header"

interface ResetPasswordSuccessProps {
  email: string
  onRetry: () => void
}

export function ResetPasswordSuccess({
  email,
  onRetry,
}: ResetPasswordSuccessProps) {
  const t = useTranslations("ResetPassword")

  return (
    <>
      <AuthHeader
        icon={<CircleCheckIcon />}
        tone="success"
        title={t("CHECK_EMAIL_TITLE")}
        description={t("CHECK_EMAIL_DESCRIPTION")}
      />
      <AuthBody className="space-y-4.5">
        <div className="flex items-center justify-center gap-2 rounded-full border bg-muted/30 px-4 py-2.5">
          <MailIcon className="size-3.5 shrink-0 text-muted-foreground" />
          <span dir="ltr" className="font-mono text-xs font-semibold break-all">
            {email}
          </span>
        </div>

        <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <ClockIcon className="size-3.5 shrink-0" />
          <span>{t("TOKEN_EXPIRATION_NOTICE")}</span>
        </p>

        <Button
          variant="outline"
          className="h-10 w-full rounded-full text-xs font-medium"
          asChild
        >
          <Link href={APP_ROUTES.AUTH.LOGIN}>
            <ArrowLeftIcon className="me-2 size-3.5 rtl:rotate-180" />
            <span>{t("BACK_TO_LOGIN_BUTTON")}</span>
          </Link>
        </Button>

        <p className="text-center text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">
            {t("DIDNT_RECEIVE_TITLE")}
          </span>{" "}
          {t("DIDNT_RECEIVE_PREFIX")}{" "}
          <button
            type="button"
            onClick={onRetry}
            className="cursor-pointer font-semibold text-primary underline-offset-4 hover:underline"
          >
            {t("TRY_ANOTHER_EMAIL")}
          </button>
        </p>
      </AuthBody>
    </>
  )
}
