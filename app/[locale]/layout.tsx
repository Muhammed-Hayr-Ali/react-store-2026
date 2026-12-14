/**
 * @file app/[locale]/layout.tsx
 * @role Root layout wrapping the entire app with global providers, themes, and server-fetched state.
 * @inputs children, params
 * @outputs Rendered JSX.
 */

import type { Metadata, Viewport } from "next"
import { notFound } from "next/navigation"
import localFont from "next/font/local"
import { NextIntlClientProvider, hasLocale } from "next-intl"

import "../globals.css"
import { routing } from "@/i18n/routing"
import { cn } from "@/lib/utils"

import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { Toaster } from "@/components/ui/sonner"
import { DirectionProvider } from "@/components/ui/direction"
import { ScrollToTop } from "@/components/shared/scroll-to-top"

import { UserProvider } from "@/lib/context/user-context"
import { getCurrentUser } from "@/lib/actions/users"
import { cookies } from "next/headers"
import { COOKIES_KEYS } from "@/lib/config/app_config"

import { CurrencyProvider } from "@/lib/context/currency-context"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { WishlistProvider } from "@/lib/context/wishlist-context"
import { CartProvider, type ActiveCartData } from "@/lib/context/cart-context"
import { getWishlistProductIds } from "@/lib/actions/wishlists"
import { getCart } from "@/lib/actions/cart"
import type { AppLocale } from "@/i18n/routing"
import { ScreenSizeIndicator } from "@/components/shared/screen-size-indicator"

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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // لا نمنع التكبير: منعه يخالف معيار WCAG 1.4.4 ويضرّ مستخدمي ضعف البصر
  userScalable: true,
}

export const metadata: Metadata = {
  manifest: "/manifest.json",
}

interface RootLayoutProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function RootLayout({
  children,
  params,
}: RootLayoutProps) {
  const { locale } = await params
  const typedLocale = locale as AppLocale
  const cookieStore = await cookies()

  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  const isRtl = ["ar", "fa", "ur", "he"].includes(locale)
  const dir = isRtl ? "rtl" : "ltr"

  const initialTheme =
    cookieStore.get(COOKIES_KEYS.APP_THEME)?.value || "system"
  const isDark = initialTheme === "dark"

  // 1. نجلب كل حالة المستخدم بالتوازي بدل تسلسل رحلات متعددة إلى Supabase
  //    في كل طلب (كان التخطيط الجذري ينتظر 5 استعلامات بالتتابع).
  const [
    currentUserResult,
    exchangeRateResult,
    wishlistResult,
    cartResult,
  ] = await Promise.all([
    getCurrentUser(),
    getStoreExchangeRate("USD", "new"),
    getWishlistProductIds(),
    getCart(),
  ])

  const currentUser = currentUserResult.success ? currentUserResult.data : null
  const permissions = currentUser?.permissions || []

  // 2. سعر الصرف من قاعدة البيانات (USD → SYP بالوحدة الجديدة)
  const exchangeRateData = exchangeRateResult.success
    ? exchangeRateResult.data
    : null

  const savedCurrency = cookieStore.get(COOKIES_KEYS.CURRENCY)?.value || "USD"

  // 3. معرفات قائمة الرغبات
  const wishlistIds = wishlistResult.success ? wishlistResult.data : []

  // 4. الحالة الأولية للسلة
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
      <body>
        <ThemeProvider initialTheme={initialTheme}>
          <NextIntlClientProvider>
            <TooltipProvider>
              <ScrollToTop />
              <UserProvider
                key={currentUser?.id ?? "anonymous"}
                user={currentUser}
                permissions={permissions}
              >
                <DirectionProvider dir={dir}>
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
                </DirectionProvider>
              </UserProvider>
            </TooltipProvider>
          </NextIntlClientProvider>
        </ThemeProvider>
        <Toaster />
        {/* <ScreenSizeIndicator /> */}
      </body>
    </html>
  )
}