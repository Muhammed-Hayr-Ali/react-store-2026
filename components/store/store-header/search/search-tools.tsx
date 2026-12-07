"use client"

import * as React from "react"
import { TypewriterClass } from "typewriter-effect"

export const POST_SPEECH_PAUSE_MS = 650
export const PRE_SUBMIT_DELAY_MS = 350

export function toPhraseList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is string => typeof item === "string" && item.trim() !== ""
  )
}

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim()
}

export function filterSuggestions(phrases: string[], query: string): string[] {
  const needle = normalizeSearchText(query)
  const unique = Array.from(new Set(phrases))
  if (!needle) return unique
  return unique.filter((phrase) => normalizeSearchText(phrase).includes(needle))
}

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  0: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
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

function disposeRecognition(instance: SpeechRecognitionInstanceLike) {
  instance.onresult = null
  instance.onerror = null
  instance.onend = null
  try {
    if (instance.abort) instance.abort()
    else instance.stop()
  } catch {
    // الجلسة متوقفة بالفعل
  }
}

interface UseVoiceSearchOptions {
  locale: string
  onTranscript: (transcript: string) => void
  onComplete: (transcript: string) => void
  onError?: () => void
}

const subscribeNoop = () => () => {}

export function useVoiceSearch({
  locale,
  onTranscript,
  onComplete,
  onError,
}: UseVoiceSearchOptions) {
  const isSupported = React.useSyncExternalStore(
    subscribeNoop,
    () => Boolean(getSpeechRecognitionCtor()),
    () => false
  )
  const [isListening, setIsListening] = React.useState(false)

  const recognitionRef = React.useRef<SpeechRecognitionInstanceLike | null>(null)
  const pauseTimerRef = React.useRef<number | null>(null)
  const stopRequestedRef = React.useRef(false)

  const callbacksRef = React.useRef({ onTranscript, onComplete, onError })
  React.useEffect(() => {
    callbacksRef.current = { onTranscript, onComplete, onError }
  })

  const clearPauseTimer = React.useCallback(() => {
    if (pauseTimerRef.current !== null) {
      window.clearTimeout(pauseTimerRef.current)
      pauseTimerRef.current = null
    }
  }, [])

  const abort = React.useCallback(() => {
    clearPauseTimer()
    const active = recognitionRef.current
    recognitionRef.current = null
    if (active) disposeRecognition(active)
    setIsListening(false)
  }, [clearPauseTimer])

  const stop = React.useCallback(() => {
    clearPauseTimer()
    stopRequestedRef.current = true
    try {
      recognitionRef.current?.stop()
    } catch {
      abort()
    }
  }, [abort, clearPauseTimer])

  const start = React.useCallback(() => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return
    abort()
    stopRequestedRef.current = false

    try {
      const recognition = new Ctor()
      recognition.lang = locale === "ar" ? "ar-SA" : "en-US"
      recognition.interimResults = true
      recognition.continuous = false

      let transcript = ""

      recognition.onresult = (event) => {
        clearPauseTimer()
        transcript = Array.from(event.results)
          .map((result) => result[0]?.transcript.trim() ?? "")
          .filter(Boolean)
          .join(" ")
        if (!transcript) return

        callbacksRef.current.onTranscript(transcript)
        if (!stopRequestedRef.current) {
          pauseTimerRef.current = window.setTimeout(() => {
            pauseTimerRef.current = null
            try {
              recognition.stop()
            } catch {
              // توقفت بالفعل
            }
          }, POST_SPEECH_PAUSE_MS)
        }
      }

      recognition.onerror = () => {
        abort()
        callbacksRef.current.onError?.()
      }

      recognition.onend = () => {
        clearPauseTimer()
        recognitionRef.current = null
        setIsListening(false)
        if (transcript || stopRequestedRef.current) {
          callbacksRef.current.onComplete(transcript)
        }
      }

      recognitionRef.current = recognition
      setIsListening(true)
      recognition.start()
    } catch {
      abort()
    }
  }, [abort, clearPauseTimer, locale])

  React.useEffect(() => abort, [abort])

  return { isSupported, isListening, start, stop, abort }
}

interface TypewriterOptions {
  write: (text: string) => void
  containerRef: React.RefObject<HTMLElement | null>
  prefix: string
  phrases: string[]
  paused: boolean
  override?: string
}

export function useTypewriterPlaceholder({
  write,
  containerRef,
  prefix,
  phrases,
  paused,
  override,
}: TypewriterOptions) {
  const [isVisible, setIsVisible] = React.useState(false)

  React.useEffect(() => {
    const el = containerRef.current
    if (!el || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(
      ([entry]) => setIsVisible(entry.isIntersecting),
      { threshold: 0.1 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [containerRef])

  React.useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches

    if (
      override ||
      paused ||
      !isVisible ||
      prefersReducedMotion ||
      phrases.length === 0
    ) {
      write(override ?? `${prefix}${phrases[0] ?? ""}`)
      return
    }

    let currentText = ""
    const render = () => write(`${prefix}${currentText}`)
    render()

    const typewriter = new TypewriterClass(null, {
      loop: true,
      delay: 55,
      deleteSpeed: 30,
      useGraphemeSplitter: true,
      onCreateTextNode: (character: string) => {
        currentText += character
        render()
        return null
      },
      onRemoveNode: ({ character }: { character?: string }) => {
        if (character && currentText.length > 0) {
          currentText = currentText.slice(0, -character.length)
          render()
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
  }, [write, prefix, phrases, paused, override, isVisible])
}