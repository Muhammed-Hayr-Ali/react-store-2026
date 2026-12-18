// lib/services/email/templates/reset-password-email.tsx
import React from "react"
import { Button, Link, Section, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"
import EmailLayout from "./layout"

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
    <EmailLayout locale={locale} title={t("RESET_PASSWORD_TITLE")}>
      <Text className="mt-0 mb-3 text-[#171717]">
        {t("GREETING", { name: firstName })}
      </Text>
      <Text className="mt-0 mb-3">{t("RESET_PASSWORD_REQUEST")}</Text>
      <Text className="mt-0 mb-6 text-sm text-[#525252]">
        {t("RESET_PASSWORD_IGNORE")}
      </Text>

      <Section className="my-7 text-center">
        <Button
          href={resetUrl}
          className="inline-block rounded-2xl bg-[#171717] px-7 py-3.5 text-sm font-semibold text-white no-underline"
        >
          {t("RESET_PASSWORD_BUTTON")}
        </Button>
      </Section>

      <Section className="mt-6 rounded-2xl border border-[#e5e5e5] bg-[#fafafa] p-4">
        <Text className="mt-0 mb-1.5 text-xs text-[#525252]">
          {t("RESET_PASSWORD_LINK_INSTRUCTION")}
        </Text>
        <Link
          href={resetUrl}
          className="block break-all font-mono text-xs text-[#171717] underline"
        >
          {resetUrl}
        </Link>
      </Section>

      <Text className="mt-4 mb-0 text-xs text-[#737373]">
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