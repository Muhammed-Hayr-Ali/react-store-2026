import { Link, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import EmailLayout from "./layout"
import { createEmailTranslator } from "@/lib/services/email/translator"

interface NewsletterBroadcastEmailProps {
  locale: AppLocale
  message: string
  unsubscribeUrl: string
}

export default function NewsletterBroadcastEmail({
  locale,
  message,
  unsubscribeUrl,
}: NewsletterBroadcastEmailProps) {
  const isArabic = locale === "ar"
  const t = createEmailTranslator(locale)
  const lines = message.split(/\r?\n/)

  return (
    <EmailLayout
      locale={locale}
      title={t("BROADCAST_TITLE")}
      footerContent={
        <Text className="mt-4 text-xs text-gray-500">
          {t("NEWSLETTER_UNSUBSCRIBE_PROMPT")}{" "}
          <Link href={unsubscribeUrl} className="text-green-700 underline">
            {t("UNSUBSCRIBE")}
          </Link>
        </Text>
      }
    >
      <Text
        className={`mb-4 whitespace-pre-line ${isArabic ? "text-right" : "text-left"}`}
      >
        {lines.map((line, index) => (
          <span key={`${index}-${line}`}>
            {line}
            {index < lines.length - 1 && <br />}
          </span>
        ))}
      </Text>
    </EmailLayout>
  )
}

Object.defineProperty(NewsletterBroadcastEmail, "PreviewProps", {
  value: {
    locale: routing.defaultLocale,
    message:
      "Hello from Marketna!\n\nHere are the latest updates from our store.",
    unsubscribeUrl: "https://example.com/unsubscribe?token=preview",
  } satisfies NewsletterBroadcastEmailProps,
})
