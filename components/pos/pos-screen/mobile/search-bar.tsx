"use client"

import type { RefObject } from "react"
import { useRouter } from "next/navigation"
import { Home, ScanBarcodeIcon, X } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"

interface MobileSearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  scannerOpen: boolean
  onToggleScanner: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}

export function MobileSearchBar({
  inputRef,
  value,
  scannerOpen,
  onToggleScanner,
  onChange,
  onSubmit,
}: MobileSearchBarProps) {
  const t = useTranslations("POS")
  const router = useRouter()

  const handleHomeClick = () => {
    router.push("/")
  }

  return (
    <form
      role="search"
      className="flex items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <div className="relative flex min-w-0 flex-1 items-center">
        <div className="pointer-events-none absolute inset-s-1.5 z-20 flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            variant="secondary"
            aria-pressed={scannerOpen}
            aria-label={t("OPEN_CAMERA")}
            onClick={onToggleScanner}
            className="pointer-events-auto size-11 shrink-0 rounded-full"
          >
            <ScanBarcodeIcon aria-hidden className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            variant="secondary"
            onClick={handleHomeClick}
            aria-label={t("HOME")}
            className="pointer-events-auto size-11 shrink-0 rounded-full"
          >
            <Home aria-hidden className="size-4" />
          </Button>
        </div>

        <Input
          ref={inputRef}
          name="q"
          // حقل بحث: لا يعرض عليه المتصفح بطاقات الدفع
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          data-lpignore="true"
          data-form-type="other"
          value={value}
          aria-label={t("SEARCH_LABEL")}
          placeholder={t("SEARCH_PLACEHOLDER")}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onChange("")
          }}
          className="h-14 w-full rounded-full ps-25 pe-12 text-center text-base md:text-base [&::-webkit-search-cancel-button]:appearance-none [&::-webkit-search-decoration]:appearance-none"
        />

        {value && (
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("CLEAR_SEARCH")}
            onClick={() => {
              onChange("")
              inputRef.current?.focus()
            }}
            className="absolute inset-e-1.5 z-20 size-10 shrink-0 rounded-full"
          >
            <X aria-hidden className="size-4" />
          </Button>
        )}
      </div>
    </form>
  )
}