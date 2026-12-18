import { Link, Section, Text } from "@react-email/components"

import { routing, type AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"
import EmailLayout from "./layout"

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
      <Text className="mt-0 mb-3 text-[#171717]">
        {t("NEWSLETTER_GREETING")}
      </Text>
      <Text className="mt-0 mb-5">
        {t("NEWSLETTER_CONFIRMATION_ADDED", { email })}
      </Text>

      <Section className="mb-5 rounded-2xl border border-[#e5e5e5] bg-[#fafafa] px-5 py-3.5 text-center">
        <Text
          dir="ltr"
          className="m-0 font-mono text-sm font-medium text-[#171717]"
        >
          {email}
        </Text>
      </Section>

      <Text className="m-0 text-sm text-[#525252]">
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