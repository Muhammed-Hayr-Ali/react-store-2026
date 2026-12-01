"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { MicIcon, SearchIcon, SquareIcon } from "lucide-react"
import { TypewriterClass } from "typewriter-effect"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"
import { useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"

const POST_SPEECH_PAUSE_MS = 650
const PRE_SUBMIT_DELAY_MS = 350

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: ArrayLike<SpeechRecognitionResultLike>
}

interface SpeechRecognitionInstanceLike {
  lang: string
  interimResults: boolean
  continuous: boolean
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort?: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null
}

// text-base على الجوال: أي خط أصغر من 16px يجعل iOS يكبّر الصفحة عند التركيز
const searchInputVariants = cva(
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
  const locale = useLocale()
  const router = useRouter()

  const formRef = React.useRef<HTMLFormElement>(null)
  const inputRef = React.useRef<HTMLInputElement>(null)
  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(null)
  const pauseTimerRef = React.useRef<number | null>(null)
  const submitTimerRef = React.useRef<number | null>(null)
  const shouldAutoSearchRef = React.useRef(false)

  const [query, setQuery] = React.useState("")
  const [isFocused, setIsFocused] = React.useState(false)
  const [isVisible, setIsVisible] = React.useState(true)
  const [isListening, setIsListening] = React.useState(false)

  const isSpeechSupported = React.useSyncExternalStore(
    () => () => {},
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  )

  const prefix = t("searchPlaceholderPrefix")
  const phrases = React.useMemo(() => {
    const raw = t.raw("searchPlaceholders")
    return Array.isArray(raw) ? (raw as string[]) : []
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, locale])

  const clearTimers = React.useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current)
      pauseTimerRef.current = null
    }
    if (submitTimerRef.current !== null) {
      window.clearTimeout(submitTimerRef.current)
      submitTimerRef.current = null
    }
  }, [])

  const navigateWithDelay = React.useCallback(
    (rawValue: string, delayMs = PRE_SUBMIT_DELAY_MS) => {
      const trimmed = rawValue.trim()
      if (!trimmed) {
        inputRef.current?.focus()
        return
      }

      if (submitTimerRef.current !== null) {
        window.clearTimeout(submitTimerRef.current)
      }

      inputRef.current?.blur()
      submitTimerRef.current = window.setTimeout(() => {
        submitTimerRef.current = null
        router.push(`${APP_ROUTES.SEARCH}?q=${encodeURIComponent(trimmed)}`)
      }, delayMs)
    },
    [router]
  )

  // مراقبة ظهور الحقل على الشاشة حتى لا تعمل 3 مؤقتات في وقت واحد[cite: 3]
  React.useEffect(() => {
    const el = formRef.current
    if (!el || typeof IntersectionObserver === "undefined") return

    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )

    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  React.useEffect(() => {
    const input = inputRef.current
    if (!input || phrases.length === 0) return

    // احترام إعداد تقليل الحركة في الجهاز[cite: 3]
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (
      prefersReducedMotion ||
      !isVisible ||
      isFocused ||
      isListening ||
      query.trim().length > 0
    ) {
      input.placeholder = isListening
        ? locale === "ar"
          ? "جاري الاستماع..."
          : "Listening..."
        : `${prefix}${phrases[0]}`
      return
    }

    let currentText = ""
    input.placeholder = prefix

    const typewriter = new TypewriterClass(null, {
      loop: true,
      delay: 55,
      deleteSpeed: 30,
      useGraphemeSplitter: true,
      onCreateTextNode: (character: string) => {
        currentText += character
        if (inputRef.current) {
          inputRef.current.placeholder = `${prefix}${currentText}`
        }
        return null
      },
      onRemoveNode: ({ character }: { character?: string }) => {
        if (character && currentText.length > 0) {
          currentText = currentText.slice(0, -character.length)
          if (inputRef.current) {
            inputRef.current.placeholder = `${prefix}${currentText}`
          }
        }
      },
    })

    for (const phrase of phrases) {
      typewriter.typeString(phrase).pauseFor(1800).deleteAll(25).pauseFor(350)
    }

    typewriter.start()

    return () => {
      typewriter.stop()
    }
  }, [locale, prefix, phrases, isVisible, isFocused, isListening, query])

  const stopVoiceInput = React.useCallback(
    (autoSearch = false) => {
      if (pauseTimerRef.current !== null) {
        window.clearTimeout(pauseTimerRef.current)
        pauseTimerRef.current = null
      }
      shouldAutoSearchRef.current = autoSearch
      const active = recognitionRef.current
      recognitionRef.current = null
      setIsListening(false)
      if (active) {
        try {
          active.stop()
        } catch {
          // تجاهل خطأ الإيقاف إذا كان قد توقف بالفعل
        }
      }
    },
    []
  )

  React.useEffect(() => {
    return () => {
      clearTimers()
      shouldAutoSearchRef.current = false
      const active = recognitionRef.current
      recognitionRef.current = null
      if (active?.abort) {
        try {
          active.abort()
        } catch {
          // تجاهل أخطاء التنظيف عند التفكيك
        }
      }
    }
  }, [clearTimers])

  const handleToggleVoice = () => {
    if (submitTimerRef.current !== null) {
      window.clearTimeout(submitTimerRef.current)
      submitTimerRef.current = null
    }

    if (isListening) {
      stopVoiceInput(true)
      navigateWithDelay(query, PRE_SUBMIT_DELAY_MS)
      return
    }

    const SpeechRecognitionCtor = getSpeechRecognitionCtor()
    if (!SpeechRecognitionCtor) return

    try {
      const recognition = new SpeechRecognitionCtor()
      recognition.lang = locale === "ar" ? "ar-SA" : "en-US"
      recognition.interimResults = true
      recognition.continuous = false
      shouldAutoSearchRef.current = false

      let finalTranscript = ""

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        if (pauseTimerRef.current !== null) {
          window.clearTimeout(pauseTimerRef.current)
          pauseTimerRef.current = null
        }

        let interimTranscript = ""
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i]
          const text = result[0]?.transcript ?? ""
          if (result.isFinal) {
            finalTranscript += `${text} `
          } else {
            interimTranscript += text
          }
        }

        const combined = `${finalTranscript}${interimTranscript}`.trim()
        if (combined) {
          setQuery(combined)
          shouldAutoSearchRef.current = true

          // تأخير زمني بسيط بعد التوقف عن النطق لإعطاء فرصة لإكمال العبارة
          pauseTimerRef.current = window.setTimeout(() => {
            pauseTimerRef.current = null
            stopVoiceInput(true)
          }, POST_SPEECH_PAUSE_MS)
        }
      }

      recognition.onerror = () => {
        if (pauseTimerRef.current !== null) {
          window.clearTimeout(pauseTimerRef.current)
          pauseTimerRef.current = null
        }
        shouldAutoSearchRef.current = false
        recognitionRef.current = null
        setIsListening(false)
      }

      recognition.onend = () => {
        if (pauseTimerRef.current !== null) {
          window.clearTimeout(pauseTimerRef.current)
          pauseTimerRef.current = null
        }
        recognitionRef.current = null
        setIsListening(false)

        if (shouldAutoSearchRef.current) {
          shouldAutoSearchRef.current = false
          setQuery((latestQuery) => {
            navigateWithDelay(latestQuery, PRE_SUBMIT_DELAY_MS)
            return latestQuery
          })
        }
      }

      recognitionRef.current = recognition
      setIsListening(true)
      recognition.start()
    } catch {
      recognitionRef.current = null
      setIsListening(false)
    }
  }

  // التنقل عبر راوتر next-intl يحافظ على بادئة اللغة (نموذج GET العادي كان يتجاوزها)[cite: 3]
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    stopVoiceInput(false)
    navigateWithDelay(query, PRE_SUBMIT_DELAY_MS)
  }

  return (
    <form
      ref={formRef}
      role="search"
      action={APP_ROUTES.SEARCH}
      method="GET"
      onSubmit={handleSubmit}
      className={cn("relative w-full", className)}
    >
      <input
        ref={inputRef}
        type="search"
        name="q"
        enterKeyHint="search"
        autoComplete="off"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        placeholder={`${prefix}${phrases[0] ?? ""}`}
        aria-label={t("searchPlaceholder")}
        className={cn(
          searchInputVariants({ variant }),
          isListening &&
            "border-primary/60 bg-background ring-2 ring-primary/15",
          inputClassName
        )}
      />

      {/* حاوية أزرار الإجراءات في نهاية الحقل (الميكروفون + البحث) */}
      <div className="absolute inset-e-1 top-1/2 flex -translate-y-1/2 items-center gap-0.5">
        {isSpeechSupported && (
          <button
            type="button"
            onClick={handleToggleVoice}
            aria-pressed={isListening}
            aria-label={
              isListening
                ? locale === "ar"
                  ? "إيقاف الاستماع الصوتي"
                  : "Stop voice search"
                : locale === "ar"
                  ? "البحث بالصوت"
                  : "Search by voice"
            }
            className={cn(
              "relative flex size-8 items-center justify-center rounded-full transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary/60",
              isListening
                ? "bg-primary/12 text-primary"
                : "text-muted-foreground hover:text-primary"
            )}
          >
            {/* أنيميشن دائري هادئ وبسيط أثناء الاستماع */}
            {isListening && (
              <>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0.5 rounded-full border border-t-primary border-r-primary/40 border-b-primary/15 border-l-primary/40 motion-safe:animate-spin"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none size-2 rounded-full bg-primary motion-safe:animate-pulse"
                />
              </>
            )}

            {!isListening && <MicIcon aria-hidden="true" className="size-4" />}

            {isListening && (
              <SquareIcon aria-hidden="true" className="sr-only size-3.5" />
            )}
          </button>
        )}

        {/* الأيقونة صارت زر إرسال فعلياً بدل أيقونة زخرفية[cite: 3] */}
        <button
          type="submit"
          aria-label={t("search")}
          className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition-colors outline-none hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/60"
        >
          <SearchIcon aria-hidden="true" className="size-4" />
        </button>
      </div>
    </form>
  )
}