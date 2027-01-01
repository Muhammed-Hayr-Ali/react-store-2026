"use client"

/**
 * @file components/dashboard/product/form-components/basic-info-section.tsx
 * @description Basic product info section: name, slug with auto-generation, and description.
 */

import * as React from "react"
import { useTranslations } from "next-intl"
import {
  Controller,
  useWatch,
  type Control,
  type UseFormSetValue,
} from "react-hook-form"
import { PackageIcon } from "lucide-react"

import { Field, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupTextarea } from "@/components/ui/input-group"
import { ProductFieldError } from "./shared-controls"
import { generateSlug, type FormInputValues, type FormOutputValues } from "./types"

interface BasicInfoSectionProps {
  control: Control<FormInputValues, unknown, FormOutputValues>
  setValue: UseFormSetValue<FormInputValues>
  isEditing: boolean
  isSlugDirty: boolean
  isSlugLockedRef: React.MutableRefObject<boolean>
}

export function BasicInfoSection({
  control,
  setValue,
  isEditing,
  isSlugDirty,
  isSlugLockedRef,
}: BasicInfoSectionProps) {
  const t = useTranslations("ProductForm")
  const descriptionValue = useWatch({ control, name: "description" }) || ""

  return (
    <div className="order-1 min-w-0 rounded-xl border border-border bg-card p-5 shadow-xs lg:order-0">
      <div className="mb-4 flex items-center gap-2 border-b border-border/60 pb-3">
        <PackageIcon className="size-4 text-primary" />
        <div>
          <h2 className="text-sm font-semibold text-card-foreground">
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
                  className="text-xs"
                  onChange={(e) => {
                    field.onChange(e)
                    if (!isEditing && (!isSlugDirty || !isSlugLockedRef.current)) {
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
                <Input
                  {...field}
                  id="product-slug"
                  placeholder={t("URL_SLUG_PLACEHOLDER")}
                  className="font-mono text-xs"
                  dir="ltr"
                  onChange={(e) => {
                    isSlugLockedRef.current = isEditing || e.target.value !== ""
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
              <InputGroup>
                <InputGroupTextarea
                  {...field}
                  id="product-description"
                  value={field.value ?? ""}
                  onChange={(e) => field.onChange(e.target.value || null)}
                  placeholder={t("DESCRIPTION_PLACEHOLDER")}
                  rows={4}
                  maxLength={500}
                  className="resize-y text-xs"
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