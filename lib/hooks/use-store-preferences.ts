"use client"

/**
 * @file lib/hooks/use-store-preferences.ts
 * @role Storefront UI preferences hooks for locale and appearance (currency removed).
 */

import * as React from "react"
import { useLocale } from "next-intl"
import { useTheme } from "next-themes"
import { usePathname, useRouter } from "@/i18n/navigation"

export type SupportedLocale = "ar" | "en"
export type StoreTheme = "light" | "dark" | "system"

const STORAGE_KEYS = {
  locale: "marketna_locale",
  theme: "marketna_theme",
} as const

function normalizeLocale(value: string | undefined): SupportedLocale {
  return value?.toLowerCase().startsWith("en") ? "en" : "ar"
}

function normalizeTheme(value: string | undefined): StoreTheme {
  if (value === "light" || value === "dark" || value === "system") {
    return value
  }
  return "system"
}

function persistPreference(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value)
  } catch {
    // Ignore storage errors in private browsing mode
  }
}

/* -------------------------------------------------------------------------- */
/* هوك مساعد لتجنب تعارض Hydration بعد اكتمال التحميل على العميل              */
/* -------------------------------------------------------------------------- */
export function useIsMounted() {
  const [isMounted, setIsMounted] = React.useState(false)

  React.useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsMounted(true))
    return () => window.cancelAnimationFrame(frame)
  }, [])

  return isMounted
}

/* -------------------------------------------------------------------------- */
/* 1. هوك ودالة تعديل اللغة (next-intl + useTransition)                       */
/* -------------------------------------------------------------------------- */
export function useLanguagePreference() {
  const router = useRouter()
  const pathname = usePathname()
  const currentLocale = normalizeLocale(useLocale())
  const isMounted = useIsMounted()

  const [isPending, startTransition] = React.useTransition()
  const [pendingOverride, setPendingOverride] = React.useState<{
    baseLocale: SupportedLocale
    nextLocale: SupportedLocale
  } | null>(null)

  const optimisticLocale: SupportedLocale =
    pendingOverride && pendingOverride.baseLocale === currentLocale
      ? pendingOverride.nextLocale
      : currentLocale

  const handleLanguageChange = React.useCallback(
    (nextLocale: string) => {
      const normalized = normalizeLocale(nextLocale)
      if (normalized === optimisticLocale || isPending) return

      setPendingOverride({
        baseLocale: currentLocale,
        nextLocale: normalized,
      })
      persistPreference(STORAGE_KEYS.locale, normalized)

      startTransition(() => {
        router.replace(pathname, { locale: normalized })
      })
    },
    [currentLocale, isPending, optimisticLocale, pathname, router]
  )

  return {
    currentLocale,
    optimisticLocale,
    isMounted,
    isPending,
    handleLanguageChange,
  }
}

/* -------------------------------------------------------------------------- */
/* 2. هوك ودالة تعديل المظهر / الثيم (next-themes)                            */
/* -------------------------------------------------------------------------- */
export function useThemePreference() {
  const { theme, setTheme } = useTheme()
  const isMounted = useIsMounted()
  const [isPending, startTransition] = React.useTransition()

  const normalizedTheme = normalizeTheme(theme)

  const handleThemeChange = React.useCallback(
    (nextTheme: string) => {
      const normalized = normalizeTheme(nextTheme)
      if (normalized === normalizedTheme || isPending) return

      persistPreference(STORAGE_KEYS.theme, normalized)

      startTransition(() => {
        setTheme(normalized)
      })
    },
    [isPending, normalizedTheme, setTheme]
  )

  return {
    theme: normalizedTheme,
    isMounted,
    isPending,
    handleThemeChange,
  }
}