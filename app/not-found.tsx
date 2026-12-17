import { cookies } from "next/headers"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"
import { COOKIES_KEYS } from "@/lib/config/app_config"
import { ThemeProvider } from "@/components/theme-provider"
import { cn } from "@/lib/utils"
import NotFoundView from "@/components/not-found"

export default async function RootNotFoundPage() {
  const locale = await getLocale().catch(() => "ar")
  const messages = await getMessages({ locale }).catch(() => undefined)
  const cookieStore = await cookies()
  const initialTheme =
    cookieStore.get(COOKIES_KEYS.APP_THEME)?.value || "system"
  const isDark = initialTheme === "dark"
  const dir = locale === "ar" ? "rtl" : "ltr"

  return (
    <div
      dir={dir}
      lang={locale}
      className={cn(
        "min-h-dvh overflow-x-clip bg-background text-foreground",
        isDark && "dark"
      )}
    >
      <ThemeProvider initialTheme={initialTheme}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <NotFoundView />
        </NextIntlClientProvider>
      </ThemeProvider>
    </div>
  )
}