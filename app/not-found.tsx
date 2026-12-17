import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"
import NotFoundView from "@/components/not-found"

export default async function RootNotFoundPage() {
  const locale = await getLocale().catch(() => "ar")
  const messages = await getMessages({ locale }).catch(() => undefined)
  const dir = locale === "ar" ? "rtl" : "ltr"

  return (
    <div
      dir={dir}
      lang={locale}
      className="min-h-dvh overflow-x-clip bg-background text-foreground"
    >
      <NextIntlClientProvider locale={locale} messages={messages}>
        <NotFoundView />
      </NextIntlClientProvider>
    </div>
  )
}