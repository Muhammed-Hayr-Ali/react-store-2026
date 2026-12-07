"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SearchIcon } from "lucide-react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { APP_ROUTES } from "@/lib/config/app-routes"

import { useSearchController } from "./search/use-search-controller"
import { toPhraseList, useTypewriterPlaceholder } from "./search/search-tools"
import { VoiceSearchButton } from "./voice-search-button"

export const searchInputVariants = cva(
  "w-full appearance-none rounded-xl border border-border/80 text-base font-normal transition-all outline-none placeholder:text-muted-foreground focus:border-primary/50 focus:bg-background focus:ring-2 focus:ring-primary/15 md:text-[13px] [&::-webkit-search-cancel-button]:hidden [&::-webkit-search-decoration]:hidden",
  {
    variants: {
      variant: {
        default: "h-11 bg-muted/40 ps-4 pe-18",
        compact: "h-10 bg-muted/40 ps-3.5 pe-18",
        sticky: "h-10 bg-background ps-3.5 pe-18",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface StoreSearchInputProps
  extends VariantProps<typeof searchInputVariants> {
  className?: string
  inputClassName?: string
}

export function StoreSearchInput({
  variant,
  className,
  inputClassName,
}: StoreSearchInputProps) {
  const t = useTranslations("StoreHeader")
  const formRef = React.useRef<HTMLFormElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [isFocused, setIsFocused] = React.useState(false)

  const search = useSearchController({
    onCommit: () => inputRef.current?.blur(),
    onEmptySubmit: () => inputRef.current?.focus(),
  })
  const { isListening } = search.voice

  const prefix = t("searchPlaceholderPrefix")
  const phrases = React.useMemo(
    () => toPhraseList(t.raw("searchPlaceholders")),
    [t]
  )

  const writePlaceholder = React.useCallback((text: string) => {
    if (inputRef.current) inputRef.current.placeholder = text
  }, [])

  useTypewriterPlaceholder({
    write: writePlaceholder,
    containerRef: formRef,
    prefix,
    phrases,
    paused: isFocused || search.query.trim() !== "",
    override: isListening ? t("voiceListening") : undefined,
  })

  return (
    <form
      ref={formRef}
      role="search"
      action={APP_ROUTES.SEARCH}
      method="GET"
      onSubmit={(event) => {
        event.preventDefault()
        search.submit()
      }}
      className={cn("relative w-full", className)}
    >
      <Input
        ref={inputRef}
        type="search"
        name="q"
        enterKeyHint="search"
        autoComplete="off"
        value={search.query}
        onChange={(e) => search.changeQuery(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        aria-label={t("searchPlaceholder")}
        className={cn(
          searchInputVariants({ variant }),
          isListening && "border-primary/60 bg-background ring-2 ring-primary/15",
          inputClassName
        )}
      />

      <div className="absolute inset-e-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {search.voice.isSupported && (
          <VoiceSearchButton
            isListening={isListening}
            onToggle={search.voice.toggle}
          />
        )}
        <Button
          type="submit"
          variant="ghost"
          size="icon"
          aria-label={t("search")}
          className="size-8 text-muted-foreground hover:text-primary"
        >
          <SearchIcon aria-hidden="true" className="size-4" />
        </Button>
      </div>

      <p role="status" className="sr-only">
        {isListening ? t("voiceListening") : ""}
      </p>
    </form>
  )
}