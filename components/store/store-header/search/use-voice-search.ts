"use client"

import * as React from "react"

import { POST_SPEECH_PAUSE_MS } from "./config"
import {
  disposeRecognition,
  getSpeechRecognitionCtor,
  type SpeechRecognitionInstanceLike,
} from "./speech-recognition"

interface UseVoiceSearchOptions {
  locale: string
  /** النص الحي أثناء التحدث */
  onTranscript: (transcript: string) => void
  /** انتهت الجلسة ويجب البحث. النص فارغ إذا أوقفها المستخدم قبل أن يتكلم */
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

  // أحدث نسخة من الدوال، لأن أحداث المتصفح تصل بعد إعادة الرسم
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

  /** إلغاء كامل دون بحث */
  const abort = React.useCallback(() => {
    clearPauseTimer()
    const active = recognitionRef.current
    recognitionRef.current = null
    if (active) disposeRecognition(active)
    setIsListening(false)
  }, [clearPauseTimer])

  /** إيقاف يدوي: ننتظر onend حتى لا تضيع آخر الكلمات */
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
        // مهلة قصيرة بعد التوقف عن الكلام لإكمال العبارة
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
