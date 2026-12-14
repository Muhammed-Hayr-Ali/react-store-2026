"use client"

import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form"

import { Field, FieldLabel } from "@/components/ui/field"
import { IconInput } from "@/components/ui/icon-input"
import { ActionFieldError } from "@/components/shared/action-field-error"

interface EmailFieldProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: string
  placeholder: string
  disabled?: boolean
}

export function EmailField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  disabled,
}: EmailFieldProps<T>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field, fieldState }) => (
        <Field data-invalid={fieldState.invalid} className="gap-1.5">
          <FieldLabel htmlFor={name} className="sr-only">
            {label}
          </FieldLabel>
          <IconInput
            {...field}
            id={name}
            type="email"
            dir="ltr"
            autoComplete="email"
            placeholder={placeholder}
            aria-invalid={fieldState.invalid}
            disabled={disabled}
            className="h-10 rounded-full px-4 text-xs md:text-xs"
          />
          {fieldState.invalid && (
            <ActionFieldError errors={[fieldState.error]} />
          )}
        </Field>
      )}
    />
  )
}
