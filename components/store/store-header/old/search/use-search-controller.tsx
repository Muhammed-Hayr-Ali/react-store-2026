"use client"

import * as React from "react"
import { useLocale } from "next-intl"

import { useRouter } from "@/i18n/navigation"
import { APP_ROUTES } from "@/lib/config/app-routes"

import { PRE_SUBMIT_DELAY_MS } from "./config"
import { useVoiceSearch } from "./use-voice-search"

interface UseSearchControllerOptions {
  /** يُستدعى لحظة تنفيذ البحث، قبل التنقل مباشرة */
  onCommit?: (term: string) => void
  onEmptySubmit?: () => void
  onVoiceError?: () => void
}

/** المنطق المشترك بين حقل سطح المكتب وشريط الجوال وشاشة البحث */
export function useSearchController({
  onCommit,
  onEmptySubmit,
  onVoiceError,
}: UseSearchControllerOptions = {}) {
  const locale = useLocale()
  const router = useRouter()
  const [query, setQuery] = React.useState("")
  const queryRef = React.useRef("")
  const submitTimerRef = React.useRef<number | null>(null)

  const updateQuery = React.useCallback((value: string) => {
    queryRef.current = value
    setQuery(value)
  }, [])

  const cancelPendingSubmit = React.useCallback(() => {
    if (submitTimerRef.current !== null) {
      window.clearTimeout(submitTimerRef.current)
      submitTimerRef.current = null
    }
  }, [])

  const scheduleSubmit = (rawValue: string) => {
    cancelPendingSubmit()
    const term = rawValue.trim()
    if (!term) {
      onEmptySubmit?.()
      return
    }
    submitTimerRef.current = window.setTimeout(() => {
      submitTimerRef.current = null
      onCommit?.(term)
      router.push(`${APP_ROUTES.SEARCH}?q=${encodeURIComponent(term)}`)
    }, PRE_SUBMIT_DELAY_MS)
  }

  const voice = useVoiceSearch({
    locale,
    onTranscript: updateQuery,
    onError: onVoiceError,
    onComplete: (transcript) => scheduleSubmit(transcript || queryRef.current),
  })

  React.useEffect(() => cancelPendingSubmit, [cancelPendingSubmit])

  return {
    query,
    voice: {
      isSupported: voice.isSupported,
      isListening: voice.isListening,
      toggle: () => {
        cancelPendingSubmit()
        if (voice.isListening) voice.stop()
        else voice.start()
      },
    },
    /** كتابة المستخدم تلغي الصوت وأي بحث معلّق */
    changeQuery: (value: string) => {
      voice.abort()
      cancelPendingSubmit()
      updateQuery(value)
    },
    submit: (value?: string) => {
      voice.abort()
      if (value !== undefined) updateQuery(value)
      scheduleSubmit(value ?? queryRef.current)
    },
    reset: () => {
      voice.abort()
      cancelPendingSubmit()
      updateQuery("")
    },
  }
}
