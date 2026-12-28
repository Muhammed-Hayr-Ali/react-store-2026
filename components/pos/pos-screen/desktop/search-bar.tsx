"use client"

import type { RefObject } from "react"
import { PlusIcon, ScanBarcodeIcon, X } from "lucide-react"
import { useTranslations } from "next-intl"

import { Input } from "@/components/ui/input"

import { Button } from "@/components/ui/button"

interface DesktopSearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  scannerOpen: boolean
  onToggleScanner: () => void
  onChange: (value: string) => void
  onSubmit: () => void
}

export function DesktopSearchBar({
  inputRef,
  value,
  scannerOpen,
  onToggleScanner,
  onChange,
  onSubmit,
}: DesktopSearchBarProps) {
  const t = useTranslations("POS")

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
        <div className="absolute inset-y-0 inset-s-1.5 z-10 flex items-center">
          <Button
            type="button"
            size="icon"
            aria-pressed={scannerOpen}
            aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
            onClick={onToggleScanner}
            className="size-8 rounded-full"
          >
            <ScanBarcodeIcon aria-hidden />
          </Button>
        </div>

        <Input
          ref={inputRef}
          type="text"
          enterKeyHint="search"
          autoComplete="off"
          spellCheck={false}
          value={value}
          aria-label={t("SEARCH_LABEL")}
          placeholder={t("SEARCH_PLACEHOLDER")}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onChange("")
          }}
          className="h-11 ps-11 pe-20 text-center"
        />

        {value && (
          <div className="absolute inset-y-0 inset-e-11 z-10 flex items-center">
            <Button
              type="button"
              size="icon"
              aria-label={t("CLEAR_SEARCH")}
              onClick={() => {
                onChange("")
                inputRef.current?.focus()
              }}
              className="size-8 rounded-full"
            >
              <X aria-hidden />
            </Button>
          </div>
        )}

        <div className="absolute inset-y-0 inset-e-1.5 z-10 flex items-center">
          <Button
            type="button"
            size="icon"
            aria-pressed={scannerOpen}
            aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
            onClick={onToggleScanner}
            className="size-8 rounded-full"
          >
            <PlusIcon aria-hidden />
          </Button>
        </div>
      </div>
    </form>
  )
}
