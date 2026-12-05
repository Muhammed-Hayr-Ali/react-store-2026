import { createTranslator } from "next-intl"
import type { AppLocale } from "@/i18n/routing"
import arabicMessages from "@/messages/ar.json"
import englishMessages from "@/messages/en.json"

const messages = {
  en: englishMessages,
  ar: arabicMessages,
} satisfies Record<AppLocale, typeof englishMessages>

export function createEmailTranslator(locale: AppLocale) {
  return createTranslator({
    locale,
    messages: messages[locale],
    namespace: "Email",
  })
}
