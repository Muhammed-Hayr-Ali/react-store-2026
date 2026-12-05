"use client"

import { useCallback } from "react"
import { useTranslations } from "next-intl"

import { getActionErrorKey } from "@/lib/actions/error-keys"

export function useActionErrorTranslator() {
  const t = useTranslations("ActionErrors")

  return useCallback(
    (error: string | null | undefined) => t(getActionErrorKey(error)),
    [t]
  )
}
