/**
 * @file app/[locale]/layout.tsx
 * @role Locale layout wrapping localized routes with global providers, themes, and server-fetched state.
 * @inputs children, params
 * @outputs Rendered JSX.
 */

import type * as React from "react"
import { cookies } from "next/headers"
import { notFound } from "next/navigation"
import { NextIntlClientProvider, hasLocale } from "next-intl"

import { routing, type AppLocale } from "@/i18n/routing"
import { COOKIES_KEYS } from "@/lib/config/app_config"

import { ThemeProvider } from "@/components/theme-provider"
import { TooltipProvider } from "@/components/ui/tooltip"
import { DirectionProvider } from "@/components/ui/direction"
import { ScrollToTop } from "@/components/shared/scroll-to-top"

import { UserProvider } from "@/lib/context/user-context"
import { getCurrentUser } from "@/lib/actions/users"

import { CurrencyProvider } from "@/lib/context/currency-context"
import { getStoreExchangeRate } from "@/lib/actions/store/queries/get-exchange-rate"
import { WishlistProvider } from "@/lib/context/wishlist-context"
import { CartProvider, type ActiveCartData } from "@/lib/context/cart-context"
import { getWishlistProductIds } from "@/lib/actions/wishlists"
import { getCart } from "@/lib/actions/cart"
import { cn } from "cn"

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
    <div
      dir={dir}
      lang={locale}
      className={cn("min-h-dvh overflow-x-clip", isDark && "dark")}
    >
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
    </div>
  )
}