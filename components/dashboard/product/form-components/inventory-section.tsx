"use client"

/**
 * @file components/dashboard/product/form-components/inventory-section.tsx
 * @description Product inventory, barcode scanner, SKU generator, stock levels, and expiration date section.
 */

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import {
  Controller,
  useWatch,
  type Control,
  type UseFormGetValues,
  type UseFormSetValue,
} from "react-hook-form"
import { addYears, format, parseISO, startOfToday } from "date-fns"
import { ar as arabicDateLocale, enUS } from "date-fns/locale"
import { toast } from "sonner"
import {
  BarcodeIcon,
  BoxesIcon,
  CalendarIcon,
  ScanBarcodeIcon,
  Wand2Icon,
  XIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Switch } from "@/components/ui/switch"
import { generateRandomSku } from "@/lib/actions/products/sku"
import { BarcodeScannerDialog, ProductFieldError } from "./shared-controls"
import {
  parseIntegerFieldValue,
  type FormInputValues,
  type FormOutputValues,
} from "./types"

interface InventorySectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  getValues: UseFormGetValues<FormInputValues>
}

export function InventorySection({
  control,
  setValue,
  getValues,
}: InventorySectionProps) {
  const t = useTranslations("ProductForm")
  const locale = useLocale()
  const [isExpirationPickerOpen, setIsExpirationPickerOpen] =
    React.useState(false)
  const [barcodeScannerOpen, setBarcodeScannerOpen] = React.useState(false)

  const expirationMinDate = startOfToday()
  const expirationMaxDate = addYears(expirationMinDate, 10)
  const productTracksInventory =
    useWatch({ control, name: "track_inventory" }) ?? false

  const handleGenerateProductSku = () => {
    const newSku = generateRandomSku(getValues("name") || "")
    setValue("sku", newSku, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  return (
    <>
      <div className="order-4 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
        <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
          <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
            <BoxesIcon className="size-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              {t("INVENTORY_AND_CODES")}
            </h2>
            <p className="text-xs text-muted-foreground">
              {t("INVENTORY_AND_CODES_DESCRIPTION")}
            </p>
          </div>
        </div>

        <FieldGroup className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Controller
              name="barcode"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel
                    htmlFor="product-barcode"
                    className="flex items-center gap-1.5 text-xs"
                  >
                    <BarcodeIcon className="size-3.5 text-muted-foreground" />
                    <span>{t("BARCODE")}</span>
                  </FieldLabel>
                  <div className="relative" dir="ltr">
                    <Input
                      {...field}
                      id="product-barcode"
                      value={field.value ?? ""}
                      placeholder="6210000000000"
                      className="h-9 rounded-full border-0 bg-muted/60 ps-3.5 pe-10 font-mono text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                      dir="ltr"
                    />
                    <div className="pointer-events-none absolute inset-y-0 inset-e-1 flex items-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => setBarcodeScannerOpen(true)}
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
                        className="pointer-events-auto size-7 cursor-pointer rounded-full text-muted-foreground transition-none hover:bg-background/80 hover:text-primary"
                      >
                        <ScanBarcodeIcon className="size-4" />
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
              name="sku"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="product-sku" className="text-xs">
                    {t("SKU_CODE")} ({t("OPTIONAL")})
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      {...field}
                      id="product-sku"
                      value={field.value ?? ""}
                      placeholder={t("SKU_PLACEHOLDER")}
                      className="h-9 rounded-full border-0 bg-muted/60 ps-3.5 pe-9 font-mono text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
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
                        onClick={handleGenerateProductSku}
                        title={t("GENERATE_SKU")}
                        aria-label={t("GENERATE_SKU")}
                        className="pointer-events-auto size-7 cursor-pointer rounded-full text-muted-foreground transition-none hover:bg-background/80 hover:text-primary"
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

          <div className="space-y-3">
            <Controller
              name="track_inventory"
              control={control}
              render={({ field }) => (
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-muted/40 px-4 py-3 text-xs font-medium">
                  <span>{t("TRACK_INVENTORY")}</span>
                  <Switch
                    checked={Boolean(field.value)}
                    onCheckedChange={(checked) => {
                      field.onChange(checked)
                      if (!checked) {
                        setValue("low_stock_threshold", 0, {
                          shouldDirty: true,
                        })
                      }
                    }}
                  />
                </label>
              )}
            />

            {productTracksInventory && (
              <div className="grid grid-cols-1 gap-4 rounded-2xl bg-muted/35 p-4 sm:grid-cols-3">
                <Controller
                  name="stock_quantity"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="product-stock-quantity"
                        className="text-xs"
                      >
                        {t("STOCK_QUANTITY")}{" "}
                        <span className="text-destructive">*</span>
                      </FieldLabel>
                      <Input
                        id="product-stock-quantity"
                        type="number"
                        step="1"
                        min="0"
                        inputMode="numeric"
                        className="h-9 rounded-full border-0 bg-background px-3.5 text-xs tabular-nums shadow-none"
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
                  name="low_stock_threshold"
                  control={control}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel
                        htmlFor="product-low-stock-threshold"
                        className="text-xs"
                      >
                        {t("LOW_STOCK_THRESHOLD")}
                      </FieldLabel>
                      <Input
                        id="product-low-stock-threshold"
                        type="number"
                        step="1"
                        min="0"
                        inputMode="numeric"
                        className="h-9 rounded-full border-0 bg-background px-3.5 text-xs tabular-nums shadow-none"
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
                  name="expiration_date"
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
                              className={`h-9 w-full justify-start gap-2 rounded-full bg-background px-3.5 text-xs font-normal hover:bg-background/80 ${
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
                              className="absolute inset-e-1 top-1/2 z-10 size-7 -translate-y-1/2 rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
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
                        <PopoverContent
                          align="start"
                          className="w-auto rounded-3xl p-0"
                        >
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
        </FieldGroup>
      </div>

      <BarcodeScannerDialog
        open={barcodeScannerOpen}
        onOpenChange={setBarcodeScannerOpen}
        title={t("SCAN_PROUDCT_BARCODE")}
        onDetected={(code) => {
          setValue("barcode", code, {
            shouldValidate: true,
            shouldDirty: true,
          })
          toast.success(t("BARCODE_SCANNED_SUCCESS", { CODE: code }))
        }}
      />
    </>
  )
}