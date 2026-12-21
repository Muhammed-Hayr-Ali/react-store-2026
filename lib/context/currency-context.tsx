"use client"

/**
 * @file lib/context/currency-context.tsx
 * @description سياق تحويل العملة من الدولار الأمريكي (USD) إلى الليرة السورية (SYP)
 * بناءً على سعر الصرف المعتمد للمتجر (`exchangeRateData.store_rate`).
 *
 * آلية العمل:
 * 1. يقرأ `CurrencyProvider` قيمة `store_rate` من `exchangeRateData` ويتحقق من صلاحيتها
 *    (رقم منتهٍ أكبر من 0)، ويضبط `hasValidRate` و`storeRate` بناءً على ذلك.
 * 2. يوفّر دالة `convertUsdToSyp(amountInUsd)` التي تستقبل مبلغاً بالدولار وتُعيد رقماً
 *    مقرّباً للأعلى (`Math.ceil`) بالليرة السورية فقط دون تنسيق نصي أو رمز عملة.
 * 3. في حال عدم صحة المدخلات (`NaN`، `Infinity`، `<= 0`) أو غياب سعر صرف صالح،
 *    تُعيد الدالة `0` كقيمة آمنة.
 * 4. يُستخدم `useCurrency()` داخل المكونات الفرعية للوصول إلى السياق، ويرمي خطأ واضحاً
 *    إذا تم استدعاؤه خارج شجرة `CurrencyProvider`.
 */

import * as React from "react"
import type { ExchangeRateRow } from "@/lib/actions/store/queries/get-exchange-rate"

/** الشكل العام للبيانات والدوال المتاحة عبر سياق العملة. */
interface CurrencyContextType {
  /** سعر الصرف الفعّال (SYP لكل 1 USD)، أو `0` إذا لم يكن صالحاً. */
  storeRate: number
  /** يشير إلى توفر سعر صرف صالح أكبر من الصفر. */
  hasValidRate: boolean
  /** سجل سعر الصرف الخام القادم من الخادم أو قاعدة البيانات. */
  exchangeRateData: ExchangeRateRow | null
  /** يحوّل مبلغاً بالدولار الأمريكي إلى رقم بالليرة السورية (مقرّب للأعلى). */
  convertUsdToSyp: (amountInUsd: number) => number
}

const CurrencyContext = React.createContext<CurrencyContextType | undefined>(
  undefined
)

/** خصائص مزوّد سياق العملة. */
interface CurrencyProviderProps {
  /** العناصر الفرعية التي ستستهلك سياق العملة. */
  children: React.ReactNode
  /** بيانات سعر الصرف الحالية، أو `null` عند عدم توفرها. */
  exchangeRateData: ExchangeRateRow | null
}

/**
 * يهيّئ سياق التحويل من الدولار إلى الليرة السورية ويحفظ الدالة المرجعية
 * عبر `useCallback` و`useMemo` لتجنب إعادة التصيير غير الضرورية.
 */
export function CurrencyProvider({
  children,
  exchangeRateData,
}: CurrencyProviderProps) {
  const rate = Number(exchangeRateData?.store_rate ?? 0)
  const hasValidRate = Number.isFinite(rate) && rate > 0
  const storeRate = hasValidRate ? rate : 0

  const convertUsdToSyp = React.useCallback(
    (amountInUsd: number): number => {
      if (!Number.isFinite(amountInUsd) || amountInUsd <= 0 || !hasValidRate) {
        return 0
      }
      return Math.ceil(amountInUsd * storeRate)
    },
    [hasValidRate, storeRate]
  )

  const value = React.useMemo<CurrencyContextType>(
    () => ({
      storeRate,
      hasValidRate,
      exchangeRateData,
      convertUsdToSyp,
    }),
    [storeRate, hasValidRate, exchangeRateData, convertUsdToSyp]
  )

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  )
}

/**
 * خطاف للوصول إلى سياق العملة ودالة `convertUsdToSyp`.
 * يجب استدعاؤه داخل مكوّن يقع ضمن `CurrencyProvider`.
 */
export function useCurrency(): CurrencyContextType {
  const context = React.useContext(CurrencyContext)
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider")
  }
  return context
}