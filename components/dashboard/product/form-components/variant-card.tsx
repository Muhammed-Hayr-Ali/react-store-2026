"use client"

/**
 * @file components/dashboard/product/form-components/variant-card.tsx
 * @description Sortable variant card with attributes, image, pricing, SKU/barcode scanner, and inventory fields.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Controller,
  useFormState,
  useWatch,
  type Control,
  type UseFormSetValue,
  type UseFormTrigger,
} from "react-hook-form"
import { addYears, format, parseISO, startOfToday } from "date-fns"
import { ar as arabicDateLocale, enUS } from "date-fns/locale"
import { useSortable } from "@dnd-kit/sortable"
import { CSS } from "@dnd-kit/utilities"
import { toast } from "sonner"
import {
  CalendarIcon,
  GripVerticalIcon,
  ImageIcon,
  ImageOffIcon,
  ScanBarcodeIcon,
  Trash2Icon,
  Wand2Icon,
  XIcon,
} from "lucide-react"

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { AspectRatio } from "@/components/ui/aspect-ratio"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { StorageImage } from "@/components/shared/storage-image"
import { generateRandomSku } from "@/lib/actions/products/sku"
import { cn } from "@/lib/utils"
import {
  BarcodeScannerDialog,
  CurrencyPicker,
  PricingSummary,
  ProductFieldError,
} from "./shared-controls"
import {
  computeUnitCostStored,
  formatStoredMoneyForInput,
  getMoneyInputProps,
  normalizePricingCurrency,
  parseIntegerFieldValue,
  parseMoneyInputToStored,
  type FormInputValues,
  type FormOutputValues,
} from "./types"
import { VariantAttributesManager } from "./variant-attributes-manager"

interface VariantCardProps {
  sortableId: string
  index: number
  defaultNumber: number
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  trigger: UseFormTrigger<FormInputValues>
  onRemove: () => void
}

export function VariantCard({
  sortableId,
  index,
  defaultNumber,
  control,
  setValue,
  trigger,
  onRemove,
}: VariantCardProps) {
  const t = useTranslations("ProductForm")
  const locale = useLocale()
  const [isExpirationPickerOpen, setIsExpirationPickerOpen] =
    React.useState(false)
  const [failedVariantImageUrl, setFailedVariantImageUrl] = React.useState<
    string | null
  >(null)
  const [variantScannerOpen, setVariantScannerOpen] = React.useState(false)
  const [moreValue, setMoreValue] = React.useState("")

  const {
    attributes: dragAttributes,
    listeners: dragListeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
    isSorting,
    newIndex,
  } = useSortable({ id: sortableId })

  const { errors: formErrors } = useFormState({ control, name: "variants" })
  const variantErrors = formErrors.variants?.[index]
  const hasHiddenError = (
    [
      "name",
      "barcode",
      "sku",
      "pricing_currency",
      "price",
      "compare_at_price",
      "pack_cost",
      "units_per_pack",
    ] as const
  ).some((key) => Boolean(variantErrors?.[key]))

  const position = (isSorting ? newIndex : index) + 1
  const orderLabel = locale.startsWith("ar")
    ? "الترتيب الحالي"
    : "Current position"

  const expirationMinDate = startOfToday()
  const expirationMaxDate = addYears(expirationMinDate, 10)
  const variantName = useWatch({ control, name: `variants.${index}.name` })
  const variantImageUrl = useWatch({
    control,
    name: `variants.${index}.image_url`,
  })
  const defaultProductImageUrl = useWatch({
    control,
    name: "default_image_url",
  })
  const productName = useWatch({ control, name: "name" })
  const variantCurrency = normalizePricingCurrency(
    useWatch({ control, name: `variants.${index}.pricing_currency` })
  )
  const variantMoneyInputProps = getMoneyInputProps(variantCurrency)
  const variantPrice = Number(
    useWatch({ control, name: `variants.${index}.price` }) ?? 0
  )
  const variantPackCost = useWatch({
    control,
    name: `variants.${index}.pack_cost`,
  })
  const variantUnitsPerPack = useWatch({
    control,
    name: `variants.${index}.units_per_pack`,
  })
  const variantUnitCostStored = computeUnitCostStored(
    variantPackCost,
    variantUnitsPerPack
  )
  const isVariantPriceBelowCost =
    variantUnitCostStored !== null && variantPrice < variantUnitCostStored

  const tracksInventory = useWatch({
    control,
    name: `variants.${index}.track_inventory`,
  })

  const previewUrl = variantImageUrl || defaultProductImageUrl || ""
  const hasVariantImageError =
    Boolean(previewUrl) && failedVariantImageUrl === previewUrl

  const allVariants = useWatch({ control, name: "variants" })
  const usedAttributeKeys = [
    ...new Set(
      (allVariants ?? []).flatMap((item) => Object.keys(item.attributes ?? {}))
    ),
  ]

  const handleGenerateSku = () => {
    const newSku = generateRandomSku(productName, variantName ?? "")
    setValue(`variants.${index}.sku`, newSku, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Translate.toString(
          transform ? { ...transform, x: 0 } : null
        ),
        transition,
      }}
      className={cn(
        "relative rounded-2xl bg-muted/35 p-4",
        isDragging && "z-20 bg-card shadow-lg ring-1 ring-primary/50"
      )}
    >
      <div className="mb-3 flex items-center justify-between border-b border-border/50 pb-2">
        <div className="flex items-center gap-2">
          <Button
            ref={setActivatorNodeRef}
            type="button"
            variant="ghost"
            size="icon"
            {...dragAttributes}
            {...dragListeners}
            title={
              locale.startsWith("ar") ? "اسحب لإعادة الترتيب" : "Drag to reorder"
            }
            aria-label={
              locale.startsWith("ar") ? "اسحب لإعادة الترتيب" : "Drag to reorder"
            }
            className="size-7 cursor-grab touch-none rounded-full text-muted-foreground active:cursor-grabbing"
          >
            <GripVerticalIcon className="size-4" />
          </Button>
          <span
            title={orderLabel}
            aria-label={`${orderLabel}: ${position}`}
            className={cn(
              "flex size-5 items-center justify-center rounded-full text-[11px] font-bold",
              position === defaultNumber
                ? "bg-primary/10 text-primary"
                : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
            )}
          >
            {position}
          </span>
          <span className="text-xs font-semibold">
            {variantName || t("VARIANT_NUMBER", { number: defaultNumber })}
          </span>
          {variantName && (
            <bdi className="text-[11px] text-muted-foreground">
              #{defaultNumber}
            </bdi>
          )}
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 cursor-pointer rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
          onClick={onRemove}
          aria-label={t("REMOVE_VARIANT")}
        >
          <Trash2Icon className="size-3.5" />
        </Button>
      </div>

      <div className="mb-3">
        <Controller
          name={`variants.${index}.attributes`}
          control={control}
          render={({ field }) => (
            <VariantAttributesManager
              attributes={field.value ?? {}}
              suggestedKeys={usedAttributeKeys}
              onChange={field.onChange}
            />
          )}
        />
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-background text-muted-foreground">
          <AspectRatio
            ratio={1 / 1}
            className="flex w-full items-center justify-center"
          >
            {hasVariantImageError ? (
              <ImageOffIcon className="size-5 stroke-[1.5] text-destructive" />
            ) : previewUrl ? (
              <StorageImage
                key={previewUrl}
                src={previewUrl}
                bucket="public"
                alt={t("IMAGE_PREVIEW")}
                nativeImg
                className="size-full object-cover"
                onLoad={() => setFailedVariantImageUrl(null)}
                onError={() => setFailedVariantImageUrl(previewUrl)}
              />
            ) : (
              <ImageIcon className="size-5 stroke-[1.5]" />
            )}
          </AspectRatio>
        </div>

        <div className="min-w-0 flex-1">
          <Controller
            name={`variants.${index}.image_url`}
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel className="text-xs">
                  {t("IMAGE_URL")} ({t("OPTIONAL")})
                </FieldLabel>
                <Input
                  {...field}
                  value={field.value ?? ""}
                  onChange={(e) => {
                    setFailedVariantImageUrl(null)
                    field.onChange(e)
                  }}
                  placeholder="https://example.com/images/variant.jpg or /site-assets/products/variant.png"
                  className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                  dir="ltr"
                />
                {fieldState.invalid && (
                  <ProductFieldError error={fieldState.error} />
                )}
              </Field>
            )}
          />
        </div>
      </div>

      <Accordion
        type="single"
        collapsible
        value={hasHiddenError ? "more" : moreValue}
        onValueChange={setMoreValue}
        className="mt-3"
      >
        <AccordionItem value="more" className="border-0">
          <AccordionTrigger className="cursor-pointer rounded-full bg-background px-4 py-2.5 text-xs font-semibold hover:no-underline">
            {t("MORE_VARIANT_OPTIONS")}
          </AccordionTrigger>
          <AccordionContent className="overflow-visible px-0.5 pt-3 pb-1 data-[state=closed]:overflow-hidden">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Controller
                name={`variants.${index}.name`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("VARIANT_NAME_OPTIONAL")}
                    </FieldLabel>
                    <Input
                      {...field}
                      value={field.value ?? ""}
                      placeholder={t("VARIANT_NAME_PLACEHOLDER")}
                      className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name={`variants.${index}.barcode`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("BARCODE")} ({t("OPTIONAL")})
                    </FieldLabel>
                    <div className="relative" dir="ltr">
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder="6210000000000"
                        className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border pe-9 font-mono"
                        dir="ltr"
                      />
                      <div className="pointer-events-none absolute inset-y-0 inset-e-0.5 flex items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={() => setVariantScannerOpen(true)}
                          title={
                            locale.startsWith("ar")
                              ? "مسح الباركود بالكاميرا"
                              : "Scan barcode"
                          }
                          aria-label={
                            locale.startsWith("ar")
                              ? "مسح الباركود بالكاميرا"
                              : "Scan barcode"
                          }
                          className="pointer-events-auto size-7 cursor-pointer rounded-full text-muted-foreground transition-none hover:text-primary"
                        >
                          <ScanBarcodeIcon className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />

              <Controller
                name={`variants.${index}.sku`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("SKU_CODE")} ({t("OPTIONAL")})
                    </FieldLabel>
                    <div className="relative">
                      <Input
                        {...field}
                        value={field.value ?? ""}
                        placeholder={t("SKU_PLACEHOLDER")}
                        className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border pr-9 font-mono"
                        dir="ltr"
                        onChange={(e) => {
                          const input = e.target
                          const caret = input.selectionStart
                          const sku = input.value
                            .replace(/\s/g, "-")
                            .toUpperCase()
                          field.onChange(sku)
                          window.requestAnimationFrame(() =>
                            input.setSelectionRange(caret, caret)
                          )
                        }}
                      />
                      <div className="pointer-events-none absolute inset-y-0 right-1 flex items-center">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          onClick={handleGenerateSku}
                          title={t("GENERATE_SKU")}
                          aria-label={t("GENERATE_SKU")}
                          className="pointer-events-auto size-7 cursor-pointer rounded-full text-muted-foreground transition-none hover:text-primary"
                        >
                          <Wand2Icon className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
            </div>

            <div className="mt-4 mb-3 flex items-center justify-between gap-2 border-t border-border/50 pt-3">
              <h3 className="text-xs font-semibold">{t("PRICING")}</h3>
              <Controller
                name={`variants.${index}.pricing_currency`}
                control={control}
                render={({ field }) => (
                  <CurrencyPicker
                    value={normalizePricingCurrency(field.value)}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Controller
                name={`variants.${index}.pack_cost`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("PACK_COST")} ({variantCurrency})
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      placeholder={t("OPTIONAL")}
                      className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) =>
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            null
                          )
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name={`variants.${index}.units_per_pack`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("UNITS_PER_PACK")}
                    </FieldLabel>
                    <Input
                      type="number"
                      step="1"
                      min="1"
                      inputMode="numeric"
                      className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                      value={
                        field.value === null || field.value === undefined
                          ? ""
                          : String(field.value)
                      }
                      onChange={(e) =>
                        field.onChange(
                          parseIntegerFieldValue(e.target.value, 1)
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <Controller
                name={`variants.${index}.price`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("PRICE")} ({variantCurrency}){" "}
                      <span className="text-destructive">*</span>
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      aria-invalid={fieldState.invalid}
                      className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) => {
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            0
                          )
                        )
                        void trigger(`variants.${index}.compare_at_price`)
                      }}
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {isVariantPriceBelowCost && (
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
                name={`variants.${index}.compare_at_price`}
                control={control}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel className="text-xs">
                      {t("COMPARE_AT_PRICE")} ({variantCurrency})
                    </FieldLabel>
                    <Input
                      type="number"
                      min="0"
                      step={variantMoneyInputProps.step}
                      inputMode={variantMoneyInputProps.inputMode}
                      placeholder={t("OPTIONAL")}
                      className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                      value={formatStoredMoneyForInput(
                        field.value,
                        variantCurrency
                      )}
                      onChange={(e) =>
                        field.onChange(
                          parseMoneyInputToStored(
                            e.target.value,
                            variantCurrency,
                            null
                          )
                        )
                      }
                      onFocus={(e) => e.target.select()}
                      onWheel={(e) => e.currentTarget.blur()}
                    />
                    {fieldState.invalid && (
                      <ProductFieldError error={fieldState.error} />
                    )}
                  </Field>
                )}
              />
              <div className="sm:col-span-2">
                <PricingSummary
                  price={variantPrice}
                  packCost={variantPackCost}
                  unitsPerPack={variantUnitsPerPack}
                  currency={variantCurrency}
                />
              </div>
            </div>

            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Controller
                  name={`variants.${index}.track_inventory`}
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl bg-background px-4 py-3 text-xs font-medium">
                      {t("TRACK_INVENTORY")}
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={(checked) => {
                          field.onChange(checked)
                          if (!checked) {
                            setValue(
                              `variants.${index}.low_stock_threshold`,
                              0,
                              { shouldDirty: true }
                            )
                          }
                        }}
                      />
                    </label>
                  )}
                />

                <Controller
                  name={`variants.${index}.is_active`}
                  control={control}
                  render={({ field }) => (
                    <label className="flex cursor-pointer items-center justify-between gap-2 rounded-2xl bg-background px-4 py-3 text-xs font-medium">
                      {t("VARIANT_ACTIVE")}
                      <Switch
                        checked={Boolean(field.value)}
                        onCheckedChange={field.onChange}
                      />
                    </label>
                  )}
                />
              </div>

              {tracksInventory && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <Controller
                    name={`variants.${index}.stock_quantity`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("STOCK_QUANTITY")}{" "}
                          <span className="text-destructive">*</span>
                        </FieldLabel>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          inputMode="numeric"
                          className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                          value={
                            field.value === null || field.value === undefined
                              ? ""
                              : String(field.value)
                          }
                          onChange={(e) =>
                            field.onChange(
                              parseIntegerFieldValue(e.target.value, 0)
                            )
                          }
                          onFocus={(e) => e.target.select()}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name={`variants.${index}.low_stock_threshold`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("LOW_STOCK_THRESHOLD")}
                        </FieldLabel>
                        <Input
                          type="number"
                          step="1"
                          min="0"
                          inputMode="numeric"
                          className="h-9 rounded-full border-0 bg-background px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border tabular-nums"
                          value={
                            field.value === null || field.value === undefined
                              ? ""
                              : String(field.value)
                          }
                          onChange={(e) =>
                            field.onChange(
                              parseIntegerFieldValue(e.target.value, 0)
                            )
                          }
                          onFocus={(e) => e.target.select()}
                          onWheel={(e) => e.currentTarget.blur()}
                        />
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />

                  <Controller
                    name={`variants.${index}.expiration_date`}
                    control={control}
                    render={({ field, fieldState }) => (
                      <Field data-invalid={fieldState.invalid}>
                        <FieldLabel className="text-xs">
                          {t("EXPIRATION_DATE")}
                        </FieldLabel>
                        <Popover
                          open={isExpirationPickerOpen}
                          onOpenChange={setIsExpirationPickerOpen}
                        >
                          <div className="relative">
                            <PopoverTrigger asChild>
                              <Button
                                type="button"
                                variant="ghost"
                                aria-invalid={fieldState.invalid}
                                className={`h-9 w-full justify-start gap-2 rounded-full bg-background px-3.5 text-xs font-normal ${
                                  field.value ? "pe-8" : "text-muted-foreground"
                                }`}
                              >
                                <CalendarIcon className="size-3.5 shrink-0" />
                                {field.value
                                  ? format(parseISO(field.value), "d/M/yyyy")
                                  : t("OPTIONAL")}
                              </Button>
                            </PopoverTrigger>
                            {field.value && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={t("CLEAR_DATE")}
                                className="absolute inset-e-1 top-1/2 z-10 size-7 -translate-y-1/2 rounded-full text-muted-foreground hover:text-foreground"
                                onClick={(event) => {
                                  event.stopPropagation()
                                  field.onChange("")
                                  setIsExpirationPickerOpen(false)
                                }}
                              >
                                <XIcon className="size-3.5" />
                              </Button>
                            )}
                          </div>
                          <PopoverContent align="start" className="w-auto rounded-3xl p-0">
                            <Calendar
                              mode="single"
                              defaultMonth={
                                field.value ? parseISO(field.value) : undefined
                              }
                              captionLayout="dropdown"
                              startMonth={expirationMinDate}
                              endMonth={expirationMaxDate}
                              disabled={[
                                { before: expirationMinDate },
                                { after: expirationMaxDate },
                              ]}
                              selected={
                                field.value ? parseISO(field.value) : undefined
                              }
                              onSelect={(date) => {
                                field.onChange(
                                  date ? format(date, "yyyy-MM-dd") : ""
                                )
                                setIsExpirationPickerOpen(false)
                              }}
                              locale={locale === "ar" ? arabicDateLocale : enUS}
                              dir={locale === "ar" ? "rtl" : "ltr"}
                            />
                          </PopoverContent>
                        </Popover>
                        {fieldState.invalid && (
                          <ProductFieldError error={fieldState.error} />
                        )}
                      </Field>
                    )}
                  />
                </div>
              )}
            </div>
          </AccordionContent>
        </AccordionItem>
      </Accordion>

      <BarcodeScannerDialog
        open={variantScannerOpen}
        onOpenChange={setVariantScannerOpen}
        title={t("SCAN_PROUDCT_BARCODE")}
        onDetected={(code) => {
          setValue(`variants.${index}.barcode`, code, {
            shouldValidate: true,
            shouldDirty: true,
          })
          toast.success(t("BARCODE_SCANNED_SUCCESS", { CODE: code }))
        }}
      />
    </div>
  )
}