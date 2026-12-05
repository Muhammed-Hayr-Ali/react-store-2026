import { Link, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import EmailLayout from "./layout"
import { createEmailTranslator } from "@/lib/services/email/translator"

interface NewsletterConfirmationEmailProps {
  email: string
  locale?: AppLocale
  unsubscribeUrl: string
}

export default function NewsletterConfirmationEmail({
  email,
  locale = routing.defaultLocale,
  unsubscribeUrl,
}: NewsletterConfirmationEmailProps) {
  const t = createEmailTranslator(locale)

  return (
    <EmailLayout
      locale={locale}
      title={t("NEWSLETTER_CONFIRMATION_TITLE")}
      footerContent={
        <Text className="mt-4 text-xs text-gray-500">
          {t("NEWSLETTER_UNSUBSCRIBE_PROMPT")}{" "}
          <Link href={unsubscribeUrl} className="text-green-700 underline">
            {t("UNSUBSCRIBE")}
          </Link>
        </Text>
      }
    >
      <Text className="mb-4">{t("NEWSLETTER_GREETING")}</Text>
      <Text className="mb-4">
        {t("NEWSLETTER_CONFIRMATION_ADDED", { email })}
      </Text>
      <Text className="mb-4">
        {t("NEWSLETTER_UNSUBSCRIBE_INFO")}
      </Text>
    </EmailLayout>
  )
}

Object.defineProperty(NewsletterConfirmationEmail, "PreviewProps", {
  value: {
    email: "customer@example.com",
    locale: routing.defaultLocale,
    unsubscribeUrl: "https://example.com/unsubscribe?token=preview",
  } satisfies NewsletterConfirmationEmailProps,
})
