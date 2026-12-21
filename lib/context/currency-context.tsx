"use client"

/**
 * @file lib/context/currency-context.tsx
 * @description Currency selection, conversion from base SYP amounts, and localized price formatting.
 */

import * as React from "react"
import type { AppLocale } from "@/i18n/routing"
import type { ExchangeRateRow } from "@/lib/actions/store/queries/get-exchange-rate"

export type SupportedCurrencyCode = "USD" | "SYP"

/** عملة يدعمها المتجر. */
export interface StoreCurrency {
  /** رمز العملة: `USD` أو `SYP`. */
  code: SupportedCurrencyCode
  /** اسم العملة بالإنجليزية. */
  name: string
  /** اسم العملة بالعربية. */
  name_ar: string
  /** الرمز المعروض بجانب السعر، حسب لغة الواجهة. */
  symbol: string
}

/** أجزاء السعر المنسقة بشكل منفصل. */
export interface FormattedPriceParts {
  /** المبلغ المنسق كرقم (بدون رمز العملة)، مثل `"12.50"` أو `"15,000"`. */
  amount: string
  /** رمز العملة حسب لغة الواجهة، مثل `"$"` أو `"ل.س"` أو `"SYP"`. */
  symbol: string
  /** اسم العملة المترجم حسب لغة الواجهة، مثل `"دولار أمريكي"` أو `"US Dollar"`. */
  name: string
  /** كود العملة القياسي (`"USD"` أو `"SYP"`). */
  code: SupportedCurrencyCode
}

const USD: StoreCurrency = {
  code: "USD",
  name: "US Dollar",
  name_ar: "دولار أمريكي",
  symbol: "$",
}

const getStoreCurrencies = (locale: AppLocale): StoreCurrency[] => [
  {
    code: "SYP",
    name: "Syrian Pound",
    name_ar: "ليرة سورية",
    symbol: locale === "ar" ? "ل.س" : "SYP",
  },
  USD,
]

interface CurrencyContextType {
  /**
   * العملة المستخدمة فعلياً في العرض.
   * تعود إلى الليرة إذا اختير الدولار ولم يتوفر سعر صرف صالح.
   */
  currentCurrency: StoreCurrency
  /** اسم العملة الحالية المترجم حسب لغة الواجهة (مثل `"دولار أمريكي"` أو `"US Dollar"`). */
  currencyName: string
  /** رمز العملة الحالية حسب لغة الواجهة (مثل `"$"` أو `"ل.س"` أو `"SYP"`). */
  currencySymbol: string
  /**
   * يغير العملة ويحفظ الاختيار في الكوكي `app_currency` لمدة سنة.
   * الرموز غير المدعومة يتم تجاهلها.
   */
  setCurrency: (code: string) => void
  /** كل العملات المتاحة، لبناء قائمة الاختيار. */
  currencies: StoreCurrency[]
  /** سعر الدولار بالليرة المعتمد للمتجر. قيمته `0` إذا لم يتوفر سعر؛ تحقق من `hasValidRate`. */
  storeRate: number
  /** هل يتوفر سعر صرف صالح (أكبر من صفر)؟ */
  hasValidRate: boolean
  /** سجل سعر الصرف كما ورد من قاعدة البيانات، أو `null`. */
  exchangeRateData: ExchangeRateRow | null
  /**
   * يحول المبلغ الأساسي (بالليرة السورية) إلى رقم بالعملة الحالية، دون تنسيق.
   * - في `SYP`: يُعاد المبلغ كما هو (عدد صحيح).
   * - في `USD`: يُقسم على `storeRate` مع تقريب لرقمين عشريين.
   */
  convertFromBaseSyp: (amountInSyp: number) => number
  /** @deprecated استخدم `convertFromBaseSyp`؛ أُبقيت للتوافق المؤقت. */
  convertFromCents: (priceInSyp: number) => number
  /** سعر منسق **مع** رمز العملة. */
  formatPrice: (priceInSyp: number) => string
  /** سعر منسق **بدون** رمز العملة. */
  formatRawPrice: (priceInSyp: number) => string
  /** يعيد المبلغ المنسق واسم العملة ورمز العملة بشكل منفصل. */
  formatPriceParts: (priceInSyp: number) => FormattedPriceParts
}

const CurrencyContext = React.createContext<CurrencyContextType | undefined>(
  undefined
)

interface CurrencyProviderProps {
  children: React.ReactNode
  exchangeRateData: ExchangeRateRow | null
  defaultCurrencyCode?: SupportedCurrencyCode
  locale: AppLocale
}

export function CurrencyProvider({
  children,
  exchangeRateData,
  defaultCurrencyCode = "SYP",
  locale,
}: CurrencyProviderProps) {
  const rate = Number(exchangeRateData?.store_rate ?? 0)
  const hasValidRate = Number.isFinite(rate) && rate > 0
  const storeRate = hasValidRate ? rate : 0

  const [selectedCode, setSelectedCode] = React.useState(() =>
    defaultCurrencyCode.toUpperCase()
  )

  const currencies = React.useMemo(() => getStoreCurrencies(locale), [locale])
  const SYP = currencies[0]!

  const setCurrency = React.useCallback(
    (code: string) => {
      const normalized = code.toUpperCase()
      if (!currencies.some((c) => c.code === normalized)) return
      setSelectedCode(normalized)
      document.cookie = `app_currency=${normalized}; path=/; max-age=31536000; SameSite=Lax`
    },
    [currencies]
  )

  // دون سعر صرف صالح نعود إلى العملة الأساسية (الليرة) بدل عرض رقم غير صحيح كدولار
  const selected = currencies.find((c) => c.code === selectedCode) ?? SYP
  const currentCurrency =
    selected.code === "USD" && !hasValidRate ? SYP : selected
  const isSyp = currentCurrency.code === "SYP"

  const currencyName =
    locale === "ar" ? currentCurrency.name_ar : currentCurrency.name
  const currencySymbol = currentCurrency.symbol

  const convertFromBaseSyp = React.useCallback(
    (amountInSyp: number): number => {
      if (!Number.isFinite(amountInSyp) || amountInSyp <= 0) return 0

      if (isSyp) {
        return Math.round(amountInSyp)
      }

      if (!hasValidRate) return 0
      return Math.round((amountInSyp / storeRate) * 100) / 100
    },
    [isSyp, hasValidRate, storeRate]
  )

  const formatters = React.useMemo(() => {
    const decimals = isSyp ? 0 : 2
    const options: Intl.NumberFormatOptions = {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }

    return {
      raw: new Intl.NumberFormat("en-US", options),
      full: isSyp
        ? null
        : new Intl.NumberFormat("en-US", {
            ...options,
            style: "currency",
            currency: "USD",
          }),
    }
  }, [isSyp])

  const formatRawPrice = React.useCallback(
    (amountInSyp: number) =>
      formatters.raw.format(convertFromBaseSyp(amountInSyp)),
    [formatters, convertFromBaseSyp]
  )

  const formatPriceParts = React.useCallback(
    (amountInSyp: number): FormattedPriceParts => ({
      amount: formatRawPrice(amountInSyp),
      symbol: currencySymbol,
      name: currencyName,
      code: currentCurrency.code,
    }),
    [formatRawPrice, currencySymbol, currencyName, currentCurrency.code]
  )

  const formatPrice = React.useCallback(
    (amountInSyp: number) => {
      const amount = convertFromBaseSyp(amountInSyp)
      return formatters.full
        ? formatters.full.format(amount)
        : `${formatters.raw.format(amount)} ${currencySymbol}`
    },
    [formatters, convertFromBaseSyp, currencySymbol]
  )

  const value = React.useMemo<CurrencyContextType>(
    () => ({
      currentCurrency,
      currencyName,
      currencySymbol,
      setCurrency,
      currencies,
      storeRate,
      hasValidRate,
      exchangeRateData,
      convertFromBaseSyp,
      convertFromCents: convertFromBaseSyp,
      formatPrice,
      formatRawPrice,
      formatPriceParts,
    }),
    [
      currentCurrency,
      currencyName,
      currencySymbol,
      setCurrency,
      currencies,
      storeRate,
      hasValidRate,
      exchangeRateData,
      convertFromBaseSyp,
      formatPrice,
      formatRawPrice,
      formatPriceParts,
    ]
  )

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  )
}

export function useCurrency(): CurrencyContextType {
  const context = React.useContext(CurrencyContext)
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider")
  }
  return context
}