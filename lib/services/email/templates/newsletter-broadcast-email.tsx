import { Link, Section, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"
import EmailLayout from "./layout"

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
        <Text className="mt-4 mb-0 text-[11px] text-[#525252]">
          {t("NEWSLETTER_UNSUBSCRIBE_PROMPT")}{" "}
          <Link
            href={unsubscribeUrl}
            className="font-medium text-[#171717] underline"
          >
            {t("UNSUBSCRIBE")}
          </Link>
        </Text>
      }
    >
      <Section className="rounded-2xl border border-[#e5e5e5] bg-[#fafafa] px-6 py-5">
        <Text
          className={`m-0 text-[15px] leading-[1.75] text-[#171717] ${
            isArabic ? "text-right" : "text-left"
          }`}
        >
          {lines.map((line, index) => (
            <span key={`${index}-${line}`}>
              {line}
              {index < lines.length - 1 && <br />}
            </span>
          ))}
        </Text>
      </Section>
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