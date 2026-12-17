/**
 * @file app/[locale]/layout.tsx
 * @role Root layout for localized routes: <html>/<body>, font, global providers, themes, and server-fetched state.
 * @inputs children, params
 * @outputs Rendered JSX.
 */

import type * as React from "react"
import type { Metadata, Viewport } from "next"
import localFont from "next/font/local"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { NextIntlClientProvider, hasLocale } from "next-intl"

import "../globals.css"

import { routing, type AppLocale } from "@/i18n/routing"
import { COOKIES_KEYS } from "@/lib/config/app_config"
import { cn } from "@/lib/utils"

import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DirectionProvider } from "@/components/ui/direction"
import { Toaster } from "@/components/ui/sonner"
import { ScrollToTop } from "@/components/shared/scroll-to-top"

import { UserProvider } from "@/lib/context/user-context"
import { getCurrentUser } from "@/lib/actions/users"

import { CurrencyProvider } from "@/lib/context/currency-context"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { WishlistProvider } from "@/lib/context/wishlist-context"
import { CartProvider, type ActiveCartData } from "@/lib/context/cart-context"
import { getWishlistProductIds } from "@/lib/actions/wishlists"
import { getCart } from "@/lib/actions/cart"

const plexArabic = localFont({
  src: [
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Thin.ttf",
      weight: "100",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-ExtraLight.ttf",
      weight: "200",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Light.ttf",
      weight: "300",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Regular.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Medium.ttf",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-SemiBold.ttf",
      weight: "600",
      style: "normal",
    },
    {
      path: "../../public/fonts/ibm-plex-sans-arabic/IBMPlexSansArabic-Bold.ttf",
      weight: "700",
      style: "normal",
    },
  ],
  display: "swap",
  variable: "--font-plex-arabic",
})

// لا نمنع التكبير: منعه يخالف معيار WCAG 1.4.4 ويضرّ مستخدمي ضعف البصر
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
}

export const metadata: Metadata = {
  manifest: "/manifest.json",
}

interface LocaleLayoutProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function LocaleLayout({
  children,
  params,
}: LocaleLayoutProps) {
  const { locale } = await params

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  const typedLocale = locale as AppLocale
  const cookieStore = await cookies()

  const isRtl = ["ar", "fa", "ur", "he"].includes(locale)
  const dir = isRtl ? "rtl" : "ltr"

  const initialTheme =
    cookieStore.get(COOKIES_KEYS.APP_THEME)?.value || "system"
  const isDark = initialTheme === "dark"

  const [currentUserResult, exchangeRateResult, wishlistResult, cartResult] =
    await Promise.all([
      getCurrentUser(),
      getStoreExchangeRate("USD", "new"),
      getWishlistProductIds(),
      getCart(),
    ])

  const currentUser = currentUserResult.success ? currentUserResult.data : null
  const permissions = currentUser?.permissions || []

  const exchangeRateData = exchangeRateResult.success
    ? exchangeRateResult.data
    : null

  const savedCurrency = cookieStore.get(COOKIES_KEYS.CURRENCY)?.value || "USD"

  const wishlistIds = wishlistResult.success ? wishlistResult.data : []

  const initialCart: ActiveCartData | null = cartResult.success
    ? (cartResult.data as ActiveCartData)
    : null

  return (
    <html
      lang={locale}
      dir={dir}
      suppressHydrationWarning
      className={cn("antialiased", plexArabic.variable, isDark && "dark")}
    >
      <body className="min-h-dvh overflow-x-clip bg-background text-foreground">
        <ThemeProvider initialTheme={initialTheme}>
          <NextIntlClientProvider>
            <DirectionProvider dir={dir}>
              <TooltipProvider>
                <ScrollToTop />
                <UserProvider
                  key={currentUser?.id ?? "anonymous"}
                  user={currentUser}
                  permissions={permissions}
                >
                  <CurrencyProvider
                    exchangeRateData={exchangeRateData}
                    defaultCurrencyCode={savedCurrency}
                    locale={typedLocale}
                  >
                    <WishlistProvider
                      key={currentUser?.id ?? "anonymous"}
                      initialWishlistIds={wishlistIds}
                    >
                      <CartProvider
                        key={currentUser?.id ?? "anonymous"}
                        initialCart={initialCart}
                      >
                        {children}
                      </CartProvider>
                    </WishlistProvider>
                  </CurrencyProvider>
                </UserProvider>
                <Toaster dir={dir} />
              </TooltipProvider>
            </DirectionProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
      </body>
    </html>
  )
}
