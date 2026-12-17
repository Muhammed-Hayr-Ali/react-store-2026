// app\not-found.tsx
import "./globals.css"

import { cookies } from "next/headers"
import { NextIntlClientProvider } from "next-intl"
import { getLocale, getMessages } from "next-intl/server"

import { COOKIES_KEYS } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"
import { ThemeProvider } from "@/components/theme-provider"
import NotFoundView from "@/components/not-found"
import localFont from "next/font/local"




const plexArabic = localFont({
  src: [
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Thin.ttf",
      weight: "100",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-ExtraLight.ttf",
      weight: "200",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "./../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-plex-arabic",
})


export default async function RootNotFoundPage() {
  const locale = await getLocale().catch(() => "ar")
  const messages = await getMessages({ locale }).catch(() => undefined)
  const cookieStore = await cookies()
  const initialTheme =
    cookieStore.get(COOKIES_KEYS.APP_THEME)?.value || "system"
  const isDark = initialTheme === "dark"
  const dir = ["ar", "fa", "ur", "he"].includes(locale) ? "rtl" : "ltr"

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={cn("antialiased", plexArabic.variable, isDark && "dark")}
    >
      <body className="min-h-dvh overflow-x-clip bg-background text-foreground">
        <ThemeProvider initialTheme={initialTheme}>
          <NextIntlClientProvider locale={locale} messages={messages}>
            <NotFoundView />
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
