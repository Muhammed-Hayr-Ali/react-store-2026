"use client"

import { useTranslations } from "next-intl"
import { MicIcon } from "lucide-react"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface VoiceSearchButtonProps {
  isListening: boolean
  onToggle: () => void
}

export function VoiceSearchButton({
  isListening,
  onToggle,
}: VoiceSearchButtonProps) {
  const t = useTranslations("StoreHeader")

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={onToggle}
      aria-pressed={isListening}
      aria-label={t(isListening ? "voiceStop" : "voiceStart")}
      className={cn(
        "relative size-8 rounded-full",
        isListening
          ? "bg-primary/10 text-primary"
          : "text-muted-foreground hover:text-primary"
      )}
    >
      {isListening ? (
        <>
          {/* حلقة دائرية هادئة أثناء الاستماع */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0.5 rounded-full border border-t-primary border-r-primary/40 border-b-primary/15 border-l-primary/40 motion-safe:animate-spin"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none size-2 rounded-full bg-primary motion-safe:animate-pulse"
          />
        </>
      ) : (
        <MicIcon aria-hidden="true" className="size-4" />
      )}
    </Button>
  )
}
