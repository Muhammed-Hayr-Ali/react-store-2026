"use client"

/**
 * @file components/dashboard/product/form-components/pricing-section.tsx
 * @description Product pricing, pack cost, units per pack, compare-at price, SYP conversion for USD, segmented profit summary, and safe decimal MoneyInput.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Controller,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
  type UseFormTrigger,
} from "react-hook-form"
import { ArrowLeftRightIcon, DollarSignIcon } from "lucide-react"

import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { useCurrency } from "@/lib/context/currency-context"
import { cn } from "@/lib/utils"
import { CurrencyPicker, ProductFieldError } from "./shared-controls"
import {
  computeUnitCostStored,
  formatStoredMoneyForInput,
  getMoneyInputProps,
  normalizePricingCurrency,
  parseIntegerFieldValue,
  type FormInputValues,
  type FormOutputValues,
} from "./types"

interface PricingSectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  getValues: UseFormGetValues<FormInputValues>
  trigger: UseFormTrigger<FormInputValues>
  isBusy: boolean
}

function MoneyInput({
  value,
  currency,
  emptyValue = null,
  onChange,
  onFocusExtra,
  onBlurExtra,
  ...props
}: {
  value: string | number | bigint | null | undefined
  currency: "SYP" | "USD"
  emptyValue?: number | null
  onChange: (nextStored: number | null) => void
  onFocusExtra?: (e: React.FocusEvent<HTMLInputElement>) => void
  onBlurExtra?: () => void
} & Omit<
  React.ComponentProps<typeof Input>,
  "value" | "onChange" | "onFocus" | "onBlur"
>) {
  const formatted = formatStoredMoneyForInput(value, currency)
  const [draft, setDraft] = React.useState(formatted)
  const [isFocused, setIsFocused] = React.useState(false)

  const moneyProps = getMoneyInputProps(currency)

  return (
    <Input
      {...props}
      type="text"
      inputMode={moneyProps.inputMode}
      dir="ltr"
      value={isFocused ? draft : formatted}
      onFocus={(e) => {
        setIsFocused(true)
        setDraft(formatted)
        onFocusExtra?.(e)
        e.currentTarget.select()
      }}
      onChange={(e) => {
        const raw = e.target.value
        setDraft(raw)

        const trimmed = raw.trim()
        if (trimmed === "") {
          onChange(emptyValue)
          return
        }

        const normalized = trimmed.replace(",", ".")
        if (currency === "USD") {
          if (!/^\d*(\.\d{0,2})?$/.test(normalized)) return
          if (normalized.endsWith(".")) return
        } else {
          if (!/^\d*$/.test(normalized)) return
        }

        const parsed = Number(normalized)
        if (!Number.isFinite(parsed) || parsed < 0) return

        const stored =
          currency === "USD"
            ? Math.round(Number((parsed * 100).toFixed(6)))
            : Math.round(parsed)
        onChange(stored)
      }}
      onBlur={() => {
        setIsFocused(false)
        const normalized = draft.trim().replace(",", ".")
        if (!normalized) {
          setDraft("")
          onChange(emptyValue)
          onBlurExtra?.()
          return
        }
        const parsed = Number(normalized)
        if (Number.isFinite(parsed) && parsed >= 0) {
          const stored =
            currency === "USD"
              ? Math.round(Number((parsed * 100).toFixed(6)))
              : Math.round(parsed)
          onChange(stored)
          setDraft(formatStoredMoneyForInput(stored, currency))
        } else {
          setDraft(formatted)
        }
        onBlurExtra?.()
      }}
      onWheel={(e) => e.currentTarget.blur()}
    />
  )
}

function PricingInfoBar({
  price,
  compareAtPrice,
  packCost,
  unitsPerPack,
  currency,
}: {
  price: number
  compareAtPrice: unknown
  packCost: unknown
  unitsPerPack: unknown
  currency: "SYP" | "USD"
}) {
  const tPos = useTranslations("POS")
  const tForm = useTranslations("ProductForm")
  const locale = useLocale()
  const { toSypPrice, hasValidRate, storeRate } = useCurrency()

  const isRtl = locale.startsWith("ar")
  const sypSymbol = isRtl ? "ل.س" : "SYP"
  const scale = currency === "USD" ? 100 : 1

  const convertedSypPrice =
    currency === "USD" ? toSypPrice({ price, pricingCurrency: "USD" }) : null
  const convertedSypCompareAt =
    currency === "USD" && compareAtPrice != null
      ? toSypPrice({
          price: Number(compareAtPrice),
          pricingCurrency: "USD",
        })
      : null

  const hasCost =
    packCost !== null &&
    packCost !== undefined &&
    packCost !== "" &&
    Number.isFinite(Number(packCost)) &&
    Number(packCost) >= 0

  const safeUnits = Math.max(1, Number(unitsPerPack) || 1)
  const costStored = hasCost ? Number(packCost) : 0
  const unitCostDisplay = costStored / scale / safeUnits
  const priceDisplay = price / scale
  const profitDisplay = priceDisplay - unitCostDisplay
  const marginPercent =
    unitCostDisplay > 0 ? (profitDisplay / unitCostDisplay) * 100 : null
  const isLoss = profitDisplay < 0

  const formatNum = (val: number, digits = currency === "USD" ? 2 : 0) =>
    Number(val.toFixed(digits)).toLocaleString("en-US", {
      minimumFractionDigits:
        digits > 0 && val % 1 !== 0 ? Math.min(2, digits) : 0,
      maximumFractionDigits: digits,
    })

  const formatSign = (val: number) => (val > 0 ? "+" : "")

  if (currency !== "USD" && !hasCost) return null

  return (
    <div className="col-span-2 overflow-hidden rounded-2xl bg-muted/40">
      {currency === "USD" && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/50 bg-background/60 px-3.5 py-2 text-xs">
          <div className="flex items-center gap-2">
            <ArrowLeftRightIcon className="size-3.5 text-primary" />
            <span className="text-muted-foreground">
              {tForm("PRICE")} ({sypSymbol}):
            </span>
            {Number.isFinite(convertedSypPrice) ? (
              <bdi
                dir="ltr"
                className="font-semibold text-foreground tabular-nums"
              >
                {Math.round(convertedSypPrice!).toLocaleString("en-US")}{" "}
                {sypSymbol}
              </bdi>
            ) : (
              <span className="text-amber-600 dark:text-amber-400">
                {tForm("EXCHANGE_RATE_UNAVAILABLE")}
              </span>
            )}
            {Number.isFinite(convertedSypCompareAt) &&
              convertedSypCompareAt! > (convertedSypPrice ?? 0) && (
                <del
                  dir="ltr"
                  className="text-[11px] text-muted-foreground tabular-nums"
                >
                  {Math.round(convertedSypCompareAt!).toLocaleString("en-US")}{" "}
                  {sypSymbol}
                </del>
              )}
          </div>

          {hasValidRate && (
            <span
              dir="ltr"
              className="font-mono text-[10px] text-muted-foreground tabular-nums"
            >
              1 USD = {storeRate.toLocaleString("en-US")} SYP
            </span>
          )}
        </div>
      )}

      {hasCost && (
        <div className="grid grid-cols-3 divide-x divide-border/50 text-xs tabular-nums rtl:divide-x-reverse">
          <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
            <span className="text-[10px] font-medium text-muted-foreground">
              {tPos("QUICK_ADD.UNIT_COST_LABEL")}
            </span>
            <bdi dir="ltr" className="font-semibold text-foreground">
              {formatNum(unitCostDisplay)} {currency}
            </bdi>
          </div>

          <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
            <span className="text-[10px] font-medium text-muted-foreground">
              {tPos(isLoss ? "QUICK_ADD.LOSS_LABEL" : "QUICK_ADD.PROFIT_LABEL")}
            </span>
            <bdi
              dir="ltr"
              className={cn(
                "font-semibold",
                isLoss
                  ? "text-destructive"
                  : "text-emerald-700 dark:text-emerald-400"
              )}
            >
              {formatSign(profitDisplay)}
              {formatNum(profitDisplay)} {currency}
            </bdi>
          </div>

          <div className="flex flex-col gap-0.5 px-3.5 py-2.5">
            <span className="text-[10px] font-medium text-muted-foreground">
              {tPos("QUICK_ADD.MARGIN_LABEL")}
            </span>
            <bdi
              dir="ltr"
              className={cn(
                "font-semibold",
                marginPercent === null
                  ? "text-muted-foreground"
                  : isLoss
                    ? "text-amber-700 dark:text-amber-400"
                    : "text-violet-700 dark:text-violet-400"
              )}
            >
              {marginPercent === null
                ? "—"
                : `${formatSign(marginPercent)}${formatNum(marginPercent, 1)}%`}
            </bdi>
          </div>
        </div>
      )}
    </div>
  )
}

export function PricingSection({
  control,
  setValue,
  getValues,
  trigger,
  isBusy,
}: PricingSectionProps) {
  const t = useTranslations("ProductForm")

  const productPricingCurrency = normalizePricingCurrency(
    useWatch({ control, name: "pricing_currency" })
  )
  const productPrice = Number(useWatch({ control, name: "price" }) ?? 0)
  const productCompareAtPrice = useWatch({ control, name: "compare_at_price" })
  const productPackCost = useWatch({ control, name: "pack_cost" })
  const productUnitsPerPack = useWatch({ control, name: "units_per_pack" })
  const productUnitCostStored = computeUnitCostStored(
    productPackCost,
    productUnitsPerPack
  )
  const isProductPriceBelowCost =
    productUnitCostStored !== null && productPrice < productUnitCostStored

  const packFollowersRef = React.useRef<number[]>([])

  const capturePackFollowers = (name: "pack_cost" | "units_per_pack") => {
    const productValue = getValues(name) ?? null
    const currency = normalizePricingCurrency(getValues("pricing_currency"))
    packFollowersRef.current = (getValues("variants") ?? []).flatMap(
      (variant, index) =>
        (variant[name] ?? null) === productValue &&
        (name === "units_per_pack" ||
          normalizePricingCurrency(variant.pricing_currency) === currency)
          ? [index]
          : []
    )
  }

  const syncPackFollowers = (
    name: "pack_cost" | "units_per_pack",
    value: number | null
  ) => {
    packFollowersRef.current.forEach((index) =>
      setValue(`variants.${index}.${name}`, value as never, {
        shouldValidate: true,
        shouldDirty: true,
      })
    )
  }

  return (
    <div className="order-3 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-border/50 pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <DollarSignIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("PRICING")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("PRICING_DESCRIPTION")}
            </p>
          </div>
        </div>

        <Controller
          name="pricing_currency"
          control={control}
          render={({ field }) => (
            <CurrencyPicker
              value={normalizePricingCurrency(field.value)}
              onChange={field.onChange}
              disabled={isBusy}
            />
          )}
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Controller
          name="pack_cost"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="product-pack-cost" className="text-xs">
                {t("PACK_COST")} ({productPricingCurrency})
              </FieldLabel>
              <MoneyInput
                id="product-pack-cost"
                value={field.value}
                currency={productPricingCurrency}
                emptyValue={null}
                placeholder={t("OPTIONAL")}
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs tabular-nums shadow-none focus-visible:ring-1 focus-visible:ring-border"
                onFocusExtra={() => capturePackFollowers("pack_cost")}
                onChange={(next) => {
                  field.onChange(next)
                  syncPackFollowers("pack_cost", next)
                }}
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        <Controller
          name="units_per_pack"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="product-units-per-pack" className="text-xs">
                {t("UNITS_PER_PACK")}
              </FieldLabel>
              <Input
                id="product-units-per-pack"
                type="number"
                step="1"
                min="1"
                inputMode="numeric"
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs tabular-nums shadow-none focus-visible:ring-1 focus-visible:ring-border"
                value={
                  field.value === null || field.value === undefined
                    ? ""
                    : String(field.value)
                }
                onChange={(e) => {
                  const next = parseIntegerFieldValue(e.target.value, 1)
                  field.onChange(next)
                  syncPackFollowers("units_per_pack", next)
                }}
                onFocus={(e) => {
                  capturePackFollowers("units_per_pack")
                  e.target.select()
                }}
                onWheel={(e) => e.currentTarget.blur()}
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        <Controller
          name="price"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="product-price" className="text-xs">
                {t("PRICE")} ({productPricingCurrency}){" "}
                <span className="text-destructive">*</span>
              </FieldLabel>
              <MoneyInput
                id="product-price"
                value={field.value}
                currency={productPricingCurrency}
                emptyValue={0}
                aria-invalid={fieldState.invalid}
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs tabular-nums shadow-none focus-visible:ring-1 focus-visible:ring-border"
                onChange={(next) => {
                  field.onChange(next ?? 0)
                  void trigger("compare_at_price")
                }}
              />
              {isProductPriceBelowCost && (
                <p className="text-[11px] text-amber-600 dark:text-amber-500">
                  {t("PRICE_BELOW_UNIT_COST")}
                </p>
              )}
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        <Controller
          name="compare_at_price"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel
                htmlFor="product-compare-at-price"
                className="text-xs"
              >
                {t("COMPARE_AT_PRICE")} ({productPricingCurrency})
              </FieldLabel>
              <MoneyInput
                id="product-compare-at-price"
                value={field.value}
                currency={productPricingCurrency}
                emptyValue={null}
                placeholder={t("OPTIONAL")}
                className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs tabular-nums shadow-none focus-visible:ring-1 focus-visible:ring-border"
                onChange={(next) => field.onChange(next)}
              />
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />

        <PricingInfoBar
          price={productPrice}
          compareAtPrice={productCompareAtPrice}
          packCost={productPackCost}
          unitsPerPack={productUnitsPerPack}
          currency={productPricingCurrency}
        />
      </div>
    </div>
  )
}