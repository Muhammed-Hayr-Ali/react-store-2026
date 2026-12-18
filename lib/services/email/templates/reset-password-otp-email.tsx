// lib/services/email/templates/reset-password-otp-email.tsx
import React from "react"
import { Section, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"
import EmailLayout from "./layout"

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
    <EmailLayout locale={locale} title={t("RESET_PASSWORD_TITLE")}>
      <Text className="mt-0 mb-3 text-[#171717]">
        {t("GREETING", { name: firstName })}
      </Text>
      <Text className="mt-0 mb-3">{t("RESET_PASSWORD_REQUEST")}</Text>
      <Text className="mt-0 mb-5 text-sm text-[#525252]">
        {t("RESET_PASSWORD_OTP_INSTRUCTION")}
      </Text>

      <Section className="my-6 rounded-2xl border border-[#e5e5e5] bg-[#fafafa] px-6 py-5 text-center">
        <Text
          dir="ltr"
          className="m-0 font-mono text-3xl font-bold tracking-[0.35em] text-[#171717]"
        >
          {otpCode}
        </Text>
      </Section>

      <Text className="mt-5 mb-2 text-sm text-[#525252]">
        {t("RESET_PASSWORD_IGNORE")}
      </Text>
      <Text className="mt-2 mb-0 text-xs text-[#737373]">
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