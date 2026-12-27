"use client"

import { useFormatter, useTranslations } from "next-intl"

/** Formats a SYP amount; `null` (unconvertible) renders as a dash. */
export function useMoney() {
  const format = useFormatter()
  const t = useTranslations("POS")

  return (value: number | null): string =>
    value === null
      ? "—"
      : t("MONEY", {
          amount: format.number(value, { maximumFractionDigits: 2 }),
        })
}
