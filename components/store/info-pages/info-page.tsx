/**
 * @file components/store/info-pages/info-page.tsx
 * @role Shared renderer for the static informational pages
 * @inputs None (no props).
 * @outputs Rendered JSX.
 *
 * (about, contact, faq, shipping, returns, terms, privacy).
 * Content lives in the `InfoPages` i18n namespace so both locales stay in sync
 * and adding a page only requires a JSON block plus a one-line route file.
 */

import { getTranslations } from "next-intl/server"

import { Link } from "@/i18n/navigation"

export type InfoPageKey =
  | "about"
  | "contact"
  | "faq"
  | "shipping"
  | "returns"
  | "terms"
  | "privacy"

interface InfoPageSection {
  heading: string
  body: string
}

export async function InfoPage({ pageKey }: { pageKey: InfoPageKey }) {
  const t = await getTranslations(`InfoPages.${pageKey}`)
  const footer = await getTranslations("InfoPages.common")

  // الأقسام تُخزَّن ككائن (لا كمصفوفة) لأن next-intl يضمن قراءة الكائنات
  // عبر t.raw، وترتيب المفاتيح محفوظ كما في ملف الرسائل.
  const sectionsObject =
    (t.raw("sections") as Record<string, InfoPageSection> | undefined) ?? {}
  const sections = Object.values(sectionsObject)

  return (
    <article className="mx-auto w-full max-w-3xl py-6 md:py-10">
      <header className="space-y-3 border-b border-border/60 pb-6">
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          {t("title")}
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground sm:text-base">
          {t("intro")}
        </p>
      </header>

      <div className="mt-6 space-y-8">
        {sections.map((section) => (
          <section key={section.heading} className="space-y-2">
            <h2 className="text-lg font-semibold text-foreground">
              {section.heading}
            </h2>
            <p className="text-sm leading-relaxed whitespace-pre-line text-muted-foreground sm:text-base">
              {section.body}
            </p>
          </section>
        ))}
      </div>

      <footer className="mt-10 border-t border-border/60 pt-6 text-sm text-muted-foreground">
        <p>{footer("needHelp")}</p>
        <Link
          href="/contact"
          className="mt-1 inline-block font-medium text-primary underline underline-offset-4"
        >
          {footer("contactUs")}
        </Link>
      </footer>
    </article>
  )
}
