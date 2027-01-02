"use client"

/**
 * @file components/dashboard/product/form-components/basic-info-section.tsx
 * @description Basic product info section: name, slug with auto-generation button, and description.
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
import { PackageIcon, Wand2Icon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group"
import { ProductFieldError } from "./shared-controls"
import {
  generateSlug,
  type FormInputValues,
  type FormOutputValues,
} from "./types"

interface BasicInfoSectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  getValues: UseFormGetValues<FormInputValues>
  isEditing: boolean
  isSlugDirty: boolean
  isSlugLockedRef: React.MutableRefObject<boolean>
}

export function BasicInfoSection({
  control,
  setValue,
  getValues,
  isEditing,
  isSlugDirty,
  isSlugLockedRef,
}: BasicInfoSectionProps) {
  const t = useTranslations("ProductForm")
  const locale = useLocale()
  const descriptionValue = useWatch({ control, name: "description" }) || ""

  const handleGenerateSlug = () => {
    const source =
      getValues("name")?.trim() ||
      getValues("sku")?.trim() ||
      getValues("barcode")?.trim() ||
      ""
    const nextSlug = generateSlug(source)
    if (!nextSlug) return

    isSlugLockedRef.current = true
    setValue("slug", nextSlug, {
      shouldValidate: true,
      shouldDirty: true,
    })
  }

  return (
    <div className="order-1 min-w-0 rounded-3xl bg-background p-5 lg:order-0">
      <div className="mb-4 flex items-center gap-2.5 border-b border-border/50 pb-3">
        <span className="flex size-8 items-center justify-center rounded-full bg-muted/60 text-primary">
          <PackageIcon className="size-4" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {t("BASIC_INFORMATION")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("BASIC_INFORMATION_DESCRIPTION")}
          </p>
        </div>
      </div>

      <FieldGroup className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Controller
            name="name"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="product-name" className="text-xs">
                  {t("PRODUCT_NAME")}{" "}
                  <span className="text-destructive">*</span>
                </FieldLabel>
                <Input
                  {...field}
                  id="product-name"
                  placeholder={t("PRODUCT_NAME_PLACEHOLDER")}
                  className="h-9 rounded-full border-0 bg-muted/60 px-3.5 text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                  onChange={(e) => {
                    field.onChange(e)
                    if (
                      !isEditing &&
                      (!isSlugDirty || !isSlugLockedRef.current)
                    ) {
                      setValue("slug", generateSlug(e.target.value), {
                        shouldValidate: true,
                        shouldDirty: true,
                      })
                    }
                  }}
                />
                {fieldState.invalid && (
                  <ProductFieldError error={fieldState.error} />
                )}
              </Field>
            )}
          />

          <Controller
            name="slug"
            control={control}
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="product-slug" className="text-xs">
                  {t("URL_SLUG")} <span className="text-destructive">*</span>
                </FieldLabel>
                <div className="relative" dir="ltr">
                  <Input
                    {...field}
                    id="product-slug"
                    placeholder={t("URL_SLUG_PLACEHOLDER")}
                    className="h-9 rounded-full border-0 bg-muted/60 ps-3.5 pe-10 font-mono text-xs shadow-none focus-visible:ring-1 focus-visible:ring-border"
                    dir="ltr"
                    onChange={(e) => {
                      isSlugLockedRef.current =
                        isEditing || e.target.value !== ""
                      field.onChange(e)
                    }}
                    onBlur={() => {
                      const cleanSlug = generateSlug(field.value ?? "")
                      if (cleanSlug && cleanSlug !== field.value) {
                        field.onChange(cleanSlug)
                      }
                      field.onBlur()
                    }}
                  />
                  <div className="pointer-events-none absolute inset-y-0 inset-e-1 flex items-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={handleGenerateSlug}
                      title={
                        locale.startsWith("ar")
                          ? "توليد Slug"
                          : "Generate slug"
                      }
                      aria-label={
                        locale.startsWith("ar")
                          ? "توليد Slug"
                          : "Generate slug"
                      }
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

        <Controller
          name="description"
          control={control}
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <div className="flex items-center justify-between">
                <FieldLabel htmlFor="product-description" className="text-xs">
                  {t("DESCRIPTION")}
                </FieldLabel>
                <span
                  className={`text-[10px] tabular-nums ${descriptionValue.length > 500 ? "text-destructive" : "text-muted-foreground"}`}
                >
                  {descriptionValue.length}/500
                </span>
              </div>
              <InputGroup className="rounded-2xl border-0 bg-muted/60 shadow-none">
                <InputGroupTextarea
                  {...field}
                  id="product-description"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  placeholder={t("DESCRIPTION_PLACEHOLDER")}
                  rows={4}
                  maxLength={500}
                  className="resize-y border-0 bg-transparent text-xs shadow-none focus-visible:ring-0"
                />
              </InputGroup>
              {fieldState.invalid && (
                <ProductFieldError error={fieldState.error} />
              )}
            </Field>
          )}
        />
      </FieldGroup>
    </div>
  )
}