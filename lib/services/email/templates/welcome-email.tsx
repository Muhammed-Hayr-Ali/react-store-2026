// lib/services/email/templates/welcome-email.tsx
import React from "react"
import { Button, Link, Section, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"
import EmailLayout from "@/lib/services/email/templates/layout"

interface WelcomeEmailProps {
  locale?: AppLocale
  userName: string
  loginUrl: string
}

export default function WelcomeEmail({
  locale = routing.defaultLocale,
  userName,
  loginUrl,
}: WelcomeEmailProps) {
  const t = createEmailTranslator(locale)

  return (
    <EmailLayout locale={locale} title={t("WELCOME_TITLE")}>
      <Text className="mt-0 mb-3 text-[#171717]">
        {t("GREETING", { name: userName })}
      </Text>
      <Text className="mt-0 mb-3">{t("WELCOME_BODY")}</Text>
      <Text className="mt-0 mb-6 text-sm text-[#525252]">
        {t("WELCOME_NEXT_STEPS")}
      </Text>

      <Section className="my-7 text-center">
        <Button
          href={loginUrl}
          className="inline-block rounded-2xl bg-[#171717] px-7 py-3.5 text-sm font-semibold text-white no-underline"
        >
          {t("WELCOME_BUTTON")}
        </Button>
      </Section>

      <Text className="mt-6 mb-0 text-xs text-[#525252]">
        {t("WELCOME_IGNORE_NOTICE")}{" "}
        <Link
          href="mailto:support@marketna.com"
          className="font-medium text-[#171717] underline"
        >
          {t("CONTACT_SUPPORT")}
        </Link>
        .
      </Text>
    </EmailLayout>
  )
}

Object.defineProperty(WelcomeEmail, "PreviewProps", {
  value: {
    locale: routing.defaultLocale,
    userName: "Marketna customer",
    loginUrl: "https://example.com/auth/login",
  } satisfies WelcomeEmailProps,
})