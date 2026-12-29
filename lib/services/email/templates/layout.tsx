// lib/services/email/templates/layout.tsx
import React from "react"
import {
  Body,
  Container,
  Font,
  Head,
  Heading,
  Hr,
  Html,
  Section,
  Tailwind,
  Text,
} from "@react-email/components"

import type { AppLocale } from "@/i18n/routing"
import { createEmailTranslator } from "@/lib/services/email/translator"

interface EmailLayoutProps {
  children: React.ReactNode
  locale: AppLocale
  title: string
  footerContent?: React.ReactNode
}

export default function EmailLayout({
  children,
  locale,
  title,
  footerContent,
}: EmailLayoutProps) {
  const isArabic = locale === "ar"
  const t = createEmailTranslator(locale)

  return (
    <Html lang={locale} dir={isArabic ? "rtl" : "ltr"}>
      <Head>
        <Font
          fontFamily="IBM Plex Sans Arabic"
          fallbackFontFamily={["Arial", "sans-serif"]}
          webFont={{
            url: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap",
            format: "woff2",
          }}
          fontWeight={400}
          fontStyle="normal"
        />
      </Head>
      <Tailwind>
        <Body className="m-0 bg-[#f4f4f5] px-4 py-10 font-sans text-[#171717] antialiased">
          <Container className="mx-auto max-w-140 overflow-hidden rounded-3xl border border-[#e5e5e5] bg-white">
            {/* شريط هوية علوي هادئ متناغم مع primary */}
            <Section className="h-1 bg-[#171717]" />

            {/* الترويسة */}
            <Section className="px-8 pt-8 pb-2 text-center">
              <Heading className="m-0 text-xl font-bold tracking-tight text-[#171717]">
                Marketna
              </Heading>
            </Section>

            {/* المحتوى الرئيسي */}
            <Section className="px-8 pt-4 pb-8 sm:px-10">
              <Heading
                className={`m-0 mb-5 text-[22px] font-bold tracking-tight text-[#171717] ${
                  isArabic ? "text-right" : "text-left"
                }`}
              >
                {title}
              </Heading>

              <div
                className={`text-[15px] leading-[1.7] text-[#525252] ${
                  isArabic ? "text-right" : "text-left"
                }`}
              >
                {children}
              </div>
            </Section>

            {/* الفاصل والتذييل */}
            <Hr className="m-0 border-[#e5e5e5]" />
            <Section className="bg-[#fafafa] px-8 py-6 text-center">
              <Text className="m-0 text-xs font-medium text-[#525252]">
                {t("COPYRIGHT", { year: new Date().getFullYear() })}
              </Text>
              <Text className="mt-1.5 mb-0 text-[11px] leading-relaxed text-[#737373]">
                {t("AUTOMATED_NOTICE")}
              </Text>
              {footerContent}
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}