"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SearchIcon } from "lucide-react"
import type { VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { APP_ROUTES } from "@/lib/config/app-routes"

import { searchInputVariants } from "./search-input-variants"
import { useSearchController } from "./search/use-search-controller"
import { useTypewriterPlaceholder } from "./search/use-typewriter-placeholder"
import { toPhraseList } from "./search/utils"
import { VoiceSearchButton } from "./voice-search-button"

interface MobileSearchTriggerProps
  extends VariantProps<typeof searchInputVariants> {
  className?: string
  inputClassName?: string
}

export function MobileSearchTrigger({
  variant,
  className,
  inputClassName,
}: MobileSearchTriggerProps) {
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
          "text-base md:text-sm [&::-webkit-search-cancel-button]:hidden",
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