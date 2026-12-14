"use client"

import { Field, FieldSeparator } from "@/components/ui/field"
import { GoogleSignInButton } from "./google-sign-in-button"

interface OAuthSectionProps {
  dividerLabel: string
  /** "after": buttons first, then the divider (sign-up). */
  dividerPosition?: "before" | "after"
  lastLoginMethod?: string | undefined
  disabled?: boolean
  onLoading?: (isLoading: boolean) => void
}

export function OAuthSection({
  dividerLabel,
  dividerPosition = "before",
  ...buttonProps
}: OAuthSectionProps) {
  const divider = (
    <FieldSeparator className="my-0 *:data-[slot=field-separator-content]:bg-card">
      {dividerLabel}
    </FieldSeparator>
  )

  return (
    <>
      {dividerPosition === "before" && divider}
      <Field>
        <GoogleSignInButton {...buttonProps} />
      </Field>
      {dividerPosition === "after" && divider}
    </>
  )
}
