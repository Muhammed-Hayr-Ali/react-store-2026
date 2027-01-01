"use client"

import type { RefObject } from "react"
import { Home, ScanBarcodeIcon, X } from "lucide-react"
import { useTranslations } from "next-intl"

import { Input } from "@/components/ui/input"

import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"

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
      <div className="relative min-w-0 flex-1">
        <div className="absolute inset-y-0 inset-s-1.5 z-10 flex items-center gap-1.5">
          <Button
            type="button"
            size="icon"
            aria-pressed={scannerOpen}
            aria-label={t("OPEN_CAMERA")}
            onClick={onToggleScanner}
            className="size-11 rounded-full"
          >
            <ScanBarcodeIcon aria-hidden />
          </Button>
          <Button
            type="button"
            size="icon"
            onClick={handleHomeClick}
            aria-label={t("HOME")}
            className="size-11 rounded-full"
          >
            <Home aria-hidden className="size-4" />
          </Button>
        </div>

        <Input
          ref={inputRef}
          name="q"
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
          className="h-14 rounded-full px-14 text-center text-base md:text-base"
        />

        {value && (
          <div className="absolute inset-y-0 inset-e-1.5 z-10 flex items-center">
            <Button
              type="button"
              size="icon"
              aria-label={t("CLEAR_SEARCH")}
              onClick={() => {
                onChange("")
                inputRef.current?.focus()
              }}
              className="size-11 rounded-full"
            >
              <X aria-hidden />
            </Button>
          </div>
        )}
      </div>
    </form>
  )
}
