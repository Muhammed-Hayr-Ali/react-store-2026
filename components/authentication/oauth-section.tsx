"use client"

import { Field, FieldSeparator } from "@/components/ui/field"
import { GoogleSignInButton } from "./google-sign-in-button"

interface OAuthSectionProps {
  dividerLabel: string
  lastLoginMethod?: string | undefined
  disabled?: boolean
  onLoading?: (isLoading: boolean) => void
}

export function OAuthSection({ dividerLabel, ...buttonProps }: OAuthSectionProps) {
  return (
    <>
      <FieldSeparator className="*:data-[slot=field-separator-content]:bg-card">
        {dividerLabel}
      </FieldSeparator>
      <Field>
        <GoogleSignInButton {...buttonProps} />
      </Field>
    </>
  )
}
