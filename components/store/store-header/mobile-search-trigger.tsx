"use client"

import * as React from "react"
import { useTranslations } from "next-intl"
import { SearchIcon } from "lucide-react"
import type { VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

import { searchInputVariants } from "./search-input-variants"
import { useTypewriterPlaceholder } from "./search/use-typewriter-placeholder"
import { toPhraseList } from "./search/utils"
import { VoiceSearchButton } from "./voice-search-button"

interface MobileSearchTriggerProps
  extends VariantProps<typeof searchInputVariants> {
  className?: string
  inputClassName?: string
  disabled?: boolean
  onClick?: () => void
  ref?: React.Ref<HTMLButtonElement>
  /** يوقف الحركة أثناء فتح شاشة البحث */
  paused?: boolean
  /** النص الملتقط بالصوت */
  transcript?: string
  isVoiceSupported?: boolean
  isListening?: boolean
  onToggleVoice?: () => void
}

/** مظهر حقل البحث مع زر المايك، دون أي input */
export function MobileSearchTrigger({
  variant,
  className,
  inputClassName,
  disabled = false,
  onClick,
  ref,
  paused = false,
  transcript = "",
  isVoiceSupported = false,
  isListening = false,
  onToggleVoice,
}: MobileSearchTriggerProps) {
  const t = useTranslations("StoreHeader")
  const containerRef = React.useRef<HTMLDivElement>(null)
  const textRef = React.useRef<HTMLSpanElement>(null)

  const prefix = t("searchPlaceholderPrefix")
  const phrases = React.useMemo(
    () => toPhraseList(t.raw("searchPlaceholders")),
    [t]
  )

  // النص في data-text حتى لا تتعارض الكتابة المباشرة مع رسم React
  const writeText = React.useCallback((text: string) => {
    if (textRef.current) textRef.current.dataset.text = text
  }, [])

  useTypewriterPlaceholder({
    write: writeText,
    containerRef,
    prefix,
    phrases,
    paused: disabled || paused,
    override: transcript || (isListening ? t("voiceListening") : undefined),
  })

  return (
    <div ref={containerRef} className={cn("relative w-full", className)}>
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
          "justify-start text-muted-foreground disabled:opacity-100",
          transcript && "text-foreground",
          isListening && "border-primary/60 bg-background ring-2 ring-primary/15",
          inputClassName
        )}
      >
        <span
          ref={textRef}
          aria-hidden="true"
          data-text={`${prefix}${phrases[0] ?? ""}`}
          className="min-w-0 truncate before:content-[attr(data-text)]"
        />
      </Button>

      {/* أزرار نهاية الشريط: المايك ثم أيقونة البحث، خارج زر الفتح */}
      <div className="pointer-events-none absolute inset-e-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {isVoiceSupported && onToggleVoice && (
          <div className="pointer-events-auto">
            <VoiceSearchButton
              isListening={isListening}
              onToggle={onToggleVoice}
            />
          </div>
        )}
        <span className="flex size-8 items-center justify-center text-muted-foreground">
          <SearchIcon aria-hidden="true" className="size-4" />
        </span>
      </div>

      <p role="status" className="sr-only">
        {isListening ? transcript || t("voiceListening") : ""}
      </p>
    </div>
  )
}
