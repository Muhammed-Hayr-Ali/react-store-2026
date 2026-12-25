"use client"

/**
 * @file lib/context/currency-context.tsx
 * @description سياق موحّد لإدارة تحويل الأسعار إلى الليرة السورية (SYP) وحساب الخصومات
 * على مستوى واجهة المتجر بناءً على سعر الصرف المعتمد (`exchangeRateData.store_rate`).
 *
 * ## آلية العمل:
 * 1. **تهيئة سعر الصرف (`CurrencyProvider`)**:
 *    - يستقبل `exchangeRateData` القادم من الخادم أو قاعدة البيانات.
 *    - يستخرج `store_rate` ويتحقق من صلاحيته (`Number.isFinite(rate) && rate > 0`).
 *    - يضبط `hasValidRate` و`storeRate` (أو `0` في حال عدم صلاحيته).
 *
 * 2. **تحويل السعر (`toSypPrice`)**:
 *    - يستقبل القيمة الخام كما تأتي من قاعدة البيانات (`number | string | null | undefined`) مع عملتها `pricingCurrency`.
 *    - يقوم بكل عمليات التحقق والتطبيع داخلياً دون حاجة لفحوصات مسبقة في المكونات:
 *      - إذا كان السعر غير موجود أو غير رقمي (`null`, `undefined`, `NaN`, `Infinity`) → يُعيد `NaN`.
 *      - إذا كانت العملة `"SYP"` → يُعيد السعر كما هو.
 *      - إذا كانت العملة `"USD"` (مخزّن بالسنت، مثال: `200` = `2$`):
 *        - إن لم يتوفر سعر صرف صالح (`!hasValidRate`) → يُعيد `NaN`.
 *        - إن كان السعر `<= 0` → يُعيد `0`.
 *        - غير ذلك → يحسب `(numeric * storeRate) / 100` مع `toFixed(6)` لمنع أخطاء الفاصلة العائمة ثم يقرّب للأعلى `Math.ceil`.
 *      - إذا كانت العملة `null` أو `undefined` أو غير مدعومة → يُعيد `NaN`.
 *
 * 3. **حساب الخصم (`getDiscount`)**:
 *    - يستقبل السعر الحالي (`price`) والسعر السابق (`compareAtPrice`) ونوع الإرجاع المطلوب (`returnType`).
 *    - يعيد `null` إذا كان أحد السعرين مفقوداً أو غير صالح، أو السعر الحالي `<= 0`، أو السعر السابق `<=` الحالي.
 *    - عند `returnType: "percent"`: يحسب نسبة الخصم المئوية الصحيحة (`Math.floor`) من **الأرقام الخام مباشرةً**
 *      قبل أي تحويل أو تقريب، لتجنّب انحراف النسبة الناتج عن `Math.ceil`. (لا يحتاج تمرير `pricingCurrency`).
 *    - عند `returnType: "amount"`: يوحّد السعرين إلى الليرة السورية عبر `toSypPrice` (يتطلب `pricingCurrency`)،
 *      ثم يعيد فرق التوفير الفعلي بالليرة السورية (`previousSyp - currentSyp`).
 *
 * 4. **الاستهلاك (`useCurrency`)**:
 *    - خطاف (Hook) للوصول إلى السياق داخل المكونات الفرعية (Client Components).
 *    - يرمي خطأً واضحاً إذا تم استدعاؤه خارج شجرة `CurrencyProvider`.
 */

import * as React from "react"
import type { ExchangeRateRow } from "@/lib/actions/store/queries/get-exchange-rate"
import type { PricingCurrency } from "@/lib/actions/products/types"






export interface ToSypPriceInput {
  price: number | string | null | undefined
  pricingCurrency?: PricingCurrency | string | null
}


/** أنواع النتيجة المدعومة في دالة `getDiscount`. */
export type DiscountReturnType = "percent" | "amount"

/** مدخلات حساب نسبة الخصم المئوية (لا تتطلب تمرير العملة). */
export interface DiscountPercentInput {
  /** السعر الحالي الخام. */
  price: number | string | null | undefined
  /** السعر السابق (قبل التخفيض) الخام. */
  compareAtPrice: number | string | null | undefined
  /** يُعيد نسبة الخصم المئوية الصحيحة (مثال: `15` يعني `15%`). */
  returnType: "percent"
}

/** مدخلات حساب قيمة التوفير بالليرة السورية (تستفيد من `pricingCurrency`). */
export interface DiscountAmountInput {
  /** السعر الحالي الخام. */
  price: number | string | null | undefined
  /** السعر السابق (قبل التخفيض) الخام. */
  compareAtPrice: number | string | null | undefined
  /** العملة المرجعية لتوحيد السعرين إلى الليرة السورية قبل الطرح. */
pricingCurrency?: PricingCurrency | string | null  /** يُعيد المبلغ المخصوم (التوفير) بالليرة السورية. */
  returnType: "amount"
}

/** اتحاد مدخلات دالة `getDiscount`. */
export type DiscountInput = DiscountPercentInput | DiscountAmountInput

/** الواجهة العامة للبيانات والدوال الموفّرة عبر `useCurrency()`. */
interface CurrencyContextType {
  /** سعر الصرف الفعّال (SYP لكل 1 USD)، أو `0` إذا لم يكن صالحاً. */
  storeRate: number
  /** يشير إلى توفر سعر صرف صالح أكبر من الصفر. */
  hasValidRate: boolean
  /** سجل سعر الصرف الخام القادم من الخادم أو قاعدة البيانات. */
  exchangeRateData: ExchangeRateRow | null
  /**
   * يعيد السعر بالليرة السورية بعد التحقق الداخلي الكامل:
   * - `SYP`: يُعيد السعر كما هو.
   * - `USD`: يحوّل السعر (بالسنت) إلى الليرة عبر `storeRate` (مقرّباً للأعلى).
   * - مدخلات غير صالحة / عملة مفقودة / لا يوجد سعر صرف: يُعيد `NaN`.
   *
   * @example
   * const price = toSypPrice({ price: product.price, pricingCurrency: product.pricing_currency })
   * // للعرض الآمن: Number.isFinite(price) ? price : "—"
   */
  toSypPrice: (input: ToSypPriceInput) => number
  /**
   * يحسب قيمة الخصم بناءً على `returnType`:
   * - `"percent"`: نسبة الخصم المئوية الصحيحة من الأرقام الخام (بدون الحاجة للعملة).
   * - `"amount"`: المبلغ المخصوم بالليرة السورية بعد تحويل السعرين عبر `toSypPrice`.
   * - يُعيد `null` في حال عدم وجود خصم صالح أو عدم صلاحية المدخلات.
   *
   * @example
   * const percent = getDiscount({ price: p.price, compareAtPrice: p.compare_at_price, returnType: "percent" })
   * const savings = getDiscount({ price: p.price, compareAtPrice: p.compare_at_price, pricingCurrency: p.pricing_currency, returnType: "amount" })
   */
  getDiscount: {
    (input: DiscountPercentInput): number | null
    (input: DiscountAmountInput): number | null
  }
}

const CurrencyContext = React.createContext<CurrencyContextType | undefined>(
  undefined
)

/** خصائص مزوّد سياق العملة. */
interface CurrencyProviderProps {
  /** العناصر الفرعية التي ستستهلك السياق. */
  children: React.ReactNode
  /** بيانات سعر الصرف الحالية، أو `null` عند عدم توفرها. */
  exchangeRateData: ExchangeRateRow | null
}

/**
 * مزوّد سياق العملة والتسعير الموحّد للمتجر.
 * يستخدم `useCallback` و`useMemo` للحفاظ على استقرار المراجع ومنع إعادة التصيير غير الضرورية.
 */
export function CurrencyProvider({
  children,
  exchangeRateData,
}: CurrencyProviderProps) {
  const rate = Number(exchangeRateData?.store_rate ?? 0)
  const hasValidRate = Number.isFinite(rate) && rate > 0
  const storeRate = hasValidRate ? rate : 0

  const toSypPrice = React.useCallback(
    ({ price, pricingCurrency }: ToSypPriceInput): number => {
      if (price == null) return Number.NaN
      const numeric = Number(price)
      if (!Number.isFinite(numeric)) return Number.NaN

      if (pricingCurrency === "SYP") return numeric

      if (pricingCurrency === "USD") {
        if (!hasValidRate) return Number.NaN
        if (numeric <= 0) return 0
        // toFixed(6) يمنع أخطاء الفاصلة العائمة (مثل 100.00000000000001) من رفع الناتج ليرة زائدة عبر Math.ceil
        return Math.ceil(Number(((numeric * storeRate) / 100).toFixed(6)))
      }

      return Number.NaN
    },
    [hasValidRate, storeRate]
  )

  const getDiscount = React.useCallback(
    (input: DiscountInput): number | null => {
      const { price, compareAtPrice, returnType } = input
      if (price == null || compareAtPrice == null) return null

      const rawCurrent = Number(price)
      const rawPrevious = Number(compareAtPrice)

      if (
        !Number.isFinite(rawCurrent) ||
        !Number.isFinite(rawPrevious) ||
        rawCurrent <= 0 ||
        rawPrevious <= rawCurrent
      ) {
        return null
      }

      // حساب النسبة من الأرقام الخام مباشرةً لتفادي انحراف التقريب بعد التحويل
      if (returnType === "percent") {
        return Math.floor(((rawPrevious - rawCurrent) / rawPrevious) * 100)
      }

      // حساب المبلغ المخصوم بالليرة السورية بعد توحيد العملة
      const currentSyp = toSypPrice({
        price: rawCurrent,
        pricingCurrency: input.pricingCurrency,
      })
      const previousSyp = toSypPrice({
        price: rawPrevious,
        pricingCurrency: input.pricingCurrency,
      })

      if (
        !Number.isFinite(currentSyp) ||
        !Number.isFinite(previousSyp) ||
        previousSyp <= currentSyp
      ) {
        return null
      }

      return previousSyp - currentSyp
    },
    [toSypPrice]
  )

  const value = React.useMemo<CurrencyContextType>(
    () => ({
      storeRate,
      hasValidRate,
      exchangeRateData,
      toSypPrice,
      getDiscount,
    }),
    [storeRate, hasValidRate, exchangeRateData, toSypPrice, getDiscount]
  )

  return (
    <CurrencyContext.Provider value={value}>
      {children}
    </CurrencyContext.Provider>
  )
}

/**
 * خطاف للوصول إلى سياق العملة (`toSypPrice`, `getDiscount`, `storeRate`, `hasValidRate`).
 * يجب استدعاؤه داخل مكوّن يقع ضمن شجرة `CurrencyProvider`.
 */
export function useCurrency(): CurrencyContextType {
  const context = React.useContext(CurrencyContext)
  if (!context) {
    throw new Error("useCurrency must be used within a CurrencyProvider")
  }
  return context
}