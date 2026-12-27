"use client"

import type { RefObject } from "react"
import { ScanBarcode, X } from "lucide-react"
import { useTranslations } from "next-intl"

import { Input } from "@/components/ui/input"

interface SearchBarProps {
  inputRef: RefObject<HTMLInputElement | null>
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
}

export function SearchBar({
  inputRef,
  value,
  onChange,
  onSubmit,
}: SearchBarProps) {
  const t = useTranslations("POS")

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault()
        onSubmit()
      }}
    >
      <ScanBarcode
        aria-hidden
        className="pointer-events-none absolute start-3 top-3.5 size-5 text-muted-foreground"
      />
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
        className="h-12 rounded-xl ps-11 pe-12 text-base shadow-none"
      />
      {value && (
        <button
          type="button"
          aria-label={t("CLEAR_SEARCH")}
          onClick={() => {
            onChange("")
            inputRef.current?.focus()
          }}
          className="absolute end-1 top-1 grid size-10 place-items-center rounded-lg text-muted-foreground hover:text-foreground"
        >
          <X aria-hidden className="size-4" />
        </button>
      )}
    </form>
  )
}
