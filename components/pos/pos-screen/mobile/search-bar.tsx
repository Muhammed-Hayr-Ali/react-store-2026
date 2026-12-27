"use client"

import type { RefObject } from "react"
import { PlusIcon, ScanBarcodeIcon, X } from "lucide-react"
import { useTranslations } from "next-intl"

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
        <button
          type="button"
          aria-pressed={scannerOpen}
          aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
          onClick={onToggleScanner}
          className={`absolute inset-s-1.5 top-1/2 z-10 grid -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors size-11 ${
            scannerOpen
              ? "bg-foreground text-background"
              : "bg-foreground/90 text-background hover:bg-foreground"
          }`}
        >
          <ScanBarcodeIcon aria-hidden className="size-4" />
        </button>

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
          className={`rounded-3xl text-center border-transparent bg-input/50 shadow-none transition-[color,box-shadow,background-color] focus-visible:border-ring focus-visible:bg-background focus-visible:ring-3 focus-visible:ring-ring/30 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 h-14 ps-14 pe-11 text-base md:text-base`}
        />

        {value && (
          <button
            type="button"
            aria-label={t("CLEAR_SEARCH")}
            onClick={() => {
              onChange("")
              inputRef.current?.focus()
            }}
            className="absolute inset-e-1.5 top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}

        <button
          type="button"
          aria-pressed={scannerOpen}
          aria-label={scannerOpen ? t("STOP_CAMERA") : t("OPEN_CAMERA")}
          onClick={onToggleScanner}
          className={`absolute inset-e-1.5 top-1/2 z-10 grid -translate-y-1/2 cursor-pointer place-items-center rounded-full transition-colors size-11 ${
            scannerOpen
              ? "bg-foreground text-background"
              : "bg-foreground/90 text-background hover:bg-foreground"
          }`}
        >
          <PlusIcon aria-hidden className="size-4" />
        </button>
      </div>
    </form>
  )
}
