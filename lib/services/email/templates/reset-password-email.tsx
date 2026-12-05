// lib/services/email/templates/reset-password-email.tsx
import React from "react"
import EmailLayout from "./layout"
import { Text, Button, Link } from "@react-email/components"
import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"

interface ResetPasswordEmailProps {
  locale?: AppLocale
  firstName: string
  resetUrl: string
}

export default function ResetPasswordEmail({
  locale = routing.defaultLocale,
  firstName,
  resetUrl,
}: ResetPasswordEmailProps) {
  const t = createEmailTranslator(locale)

  return (
    <EmailLayout
      locale={locale}
      title={t("RESET_PASSWORD_TITLE")}
    >
      <Text className="mb-4">
        {t("GREETING", { name: firstName })}
      </Text>
      <Text className="mb-4">
        {t("RESET_PASSWORD_REQUEST")}
      </Text>
      <Text className="mb-6">
        {t("RESET_PASSWORD_IGNORE")}
      </Text>

      <Button
        href={resetUrl}
        className="mx-auto my-6 block w-fit rounded-xl bg-green-700 px-6 py-3 text-center font-bold text-white no-underline"
      >
        {t("RESET_PASSWORD_BUTTON")}
      </Button>

      <Text className="mt-8 text-sm text-gray-500">
        {t("RESET_PASSWORD_LINK_INSTRUCTION")}
        <br />
        <Link href={resetUrl} className="break-all text-green-700">
          {resetUrl}
        </Link>
      </Text>
      <Text className="mt-4 text-xs text-gray-400">
        {t("RESET_PASSWORD_EXPIRATION")}
      </Text>
    </EmailLayout>
  )
}

Object.defineProperty(ResetPasswordEmail, "PreviewProps", {
  value: {
    locale: routing.defaultLocale,
    firstName: "Alex",
    resetUrl: "https://example.com/auth/reset-password?token=preview",
  } satisfies ResetPasswordEmailProps,
})
