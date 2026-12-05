// lib/services/email/templates/reset-password-otp-email.tsx
import React from "react"
import EmailLayout from "./layout"
import { Section, Text } from "@react-email/components"
import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"

interface ResetPasswordOtpEmailProps {
  locale?: AppLocale
  firstName: string
  otpCode: string
  expiresInMinutes?: number
}

export default function ResetPasswordOtpEmail({
  locale = routing.defaultLocale,
  firstName,
  otpCode,
  expiresInMinutes = 15,
}: ResetPasswordOtpEmailProps) {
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
        {t("RESET_PASSWORD_OTP_INSTRUCTION")}
      </Text>

      <Section className="my-6 rounded-xl border border-green-200 bg-green-50 px-6 py-4 text-center">
        <Text
          dir="ltr"
          className="m-0 font-mono text-3xl font-bold tracking-[0.35em] text-green-800"
        >
          {otpCode}
        </Text>
      </Section>

      <Text className="mt-6 text-sm text-gray-500">
        {t("RESET_PASSWORD_IGNORE")}
      </Text>
      <Text className="mt-4 text-xs text-gray-400">
        {t("RESET_PASSWORD_OTP_EXPIRATION", { minutes: expiresInMinutes })}
      </Text>
    </EmailLayout>
  )
}

Object.defineProperty(ResetPasswordOtpEmail, "PreviewProps", {
  value: {
    locale: routing.defaultLocale,
    firstName: "Alex",
    otpCode: "482915",
    expiresInMinutes: 15,
  } satisfies ResetPasswordOtpEmailProps,
})