"use client"

import * as React from "react"
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
} from "react-hook-form"
import { EyeIcon, EyeOffIcon } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { IconInput } from "@/components/ui/icon-input"
import { ActionFieldError } from "@/components/shared/action-field-error"

interface PasswordFieldProps<T extends FieldValues> {
  control: Control<T>
  name: FieldPath<T>
  label: string
  placeholder: string
  autoComplete: "current-password" | "new-password"
  showLabel: string
  hideLabel: string
  disabled?: boolean
  /** Rendered under the input, e.g. "Forgot password?" */
  labelAction?: React.ReactNode
}

export function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  placeholder,
  autoComplete,
  showLabel,
  hideLabel,
  disabled,
  labelAction,
}: PasswordFieldProps<T>) {
  const [visible, setVisible] = React.useState(false)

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
            type={visible ? "text" : "password"}
            placeholder={placeholder}
            autoComplete={autoComplete}
            aria-invalid={fieldState.invalid}
            disabled={disabled}
            className="h-10 rounded-full ps-4 text-xs md:text-xs"
            suffixIcon={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setVisible((v) => !v)}
                className="size-7 cursor-pointer text-muted-foreground hover:bg-transparent hover:text-foreground"
              >
                {visible ? (
                  <EyeIcon className="size-3.5" />
                ) : (
                  <EyeOffIcon className="size-3.5" />
                )}
                <span className="sr-only">{visible ? hideLabel : showLabel}</span>
              </Button>
            }
          />
          {fieldState.invalid && (
            <ActionFieldError errors={[fieldState.error]} />
          )}
          {labelAction && (
            <div className="flex justify-end pt-0.5">{labelAction}</div>
          )}
        </Field>
      )}
    />
  )
}
