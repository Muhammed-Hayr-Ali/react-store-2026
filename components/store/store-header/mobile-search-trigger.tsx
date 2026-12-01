"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SearchIcon } from "lucide-react"
import type { VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

import { searchInputVariants } from "./search-input-variants"
import { toPhraseList } from "./search/utils"

interface MobileSearchTriggerProps
  extends VariantProps<typeof searchInputVariants> {
  className?: string
  inputClassName?: string
  disabled?: boolean
  onClick?: () => void
  ref?: React.Ref<HTMLButtonElement>
}

/** مظهر حقل البحث فقط: بلا input وبلا مؤقتات */
export function MobileSearchTrigger({
  variant,
  className,
  inputClassName,
  disabled,
  onClick,
  ref,
}: MobileSearchTriggerProps) {
  const t = useTranslations("StoreHeader")
  const first = toPhraseList(t.raw("searchPlaceholders"))[0] ?? ""

  return (
    <div className={cn("relative w-full", className)}>
      <Button
        ref={ref}
        type="button"
        variant="ghost"
        disabled={disabled}
        onClick={onClick}
        aria-haspopup="dialog"
        aria-label={t("openSearch")}
        className={cn(
          searchInputVariants({ variant }),
          "justify-start pe-11 text-muted-foreground disabled:opacity-100",
          inputClassName
        )}
      >
        <span className="truncate">{`${t("searchPlaceholderPrefix")}${first}`}</span>
        <SearchIcon
          aria-hidden="true"
          className="absolute inset-e-3 top-1/2 size-4 -translate-y-1/2"
        />
      </Button>
    </div>
  )
}
