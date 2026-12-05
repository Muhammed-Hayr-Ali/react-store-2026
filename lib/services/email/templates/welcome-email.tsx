// lib/services/email/templates/welcome-email.tsx
import React from "react"
import { Text, Link, Button } from "@react-email/components"

import EmailLayout from "@/lib/services/email/templates/layout"
import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"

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
    <EmailLayout
      locale={locale}
      title={t("WELCOME_TITLE")}
    >
      <Text className="mb-4">
        {t("GREETING", { name: userName })}
      </Text>
      <Text className="mb-4">
        {t("WELCOME_BODY")}
      </Text>
      <Text className="mb-6">
        {t("WELCOME_NEXT_STEPS")}
      </Text>

      {/* زر تفاعلي */}
      <Button
        href={loginUrl}
        className="mx-auto my-6 block w-fit rounded-xl bg-green-700 px-6 py-3 text-center font-bold text-white no-underline"
      >
        {t("WELCOME_BUTTON")}
      </Button>

      <Text className="mt-8 text-sm text-gray-500">
        {t("WELCOME_IGNORE_NOTICE")}{" "}
        <Link href="mailto:support@marketna.com" className="text-green-700">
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
