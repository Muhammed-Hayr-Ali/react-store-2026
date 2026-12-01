/**
 * @file components/dashboard/product/voice-product-input.tsx
 * @role Client-side conversational voice agent for building a product draft.
 *       Records each turn for Whisper, sends conversation context to the AI,
 *       speaks the reply, and applies the draft only after explicit consent.
 */

"use client"

import * as React from "react"
import { useLocale, useTranslations } from "next-intl"
import { toast } from "sonner"
import {
  AlertCircleIcon,
  CheckIcon,
  LoaderCircleIcon,
  MicIcon,
  PlayIcon,
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { cn } from "@/lib/utils"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import type { Category } from "@/lib/actions/categories"
import type { BrandRecord } from "@/lib/actions/brands/types"
import {
  parseVoiceProductDraft,
  synthesizeVoiceReply,
  transcribeVoiceAudio,
} from "@/lib/actions/products"
import { resolveVoiceProductReferences } from "@/lib/actions/products/mutations/resolve-voice-product-references"
import type { VoiceProductDraft } from "@/lib/actions/products/types"

export interface VoiceReferenceItem {
  id: string
  name: string
  name_ar?: string | null
}

interface VoiceProductInputProps {
  categories: readonly VoiceReferenceItem[]
  brands: readonly VoiceReferenceItem[]
  onApply: (
    draft: VoiceProductDraft,
    references: { category: Category | null; brand: BrandRecord | null }
  ) => void
  disabled?: boolean
}

type VoiceMessage = {
  role: "user" | "assistant"
  content: string
}

type VoiceNotice =
  | "MIC_DENIED"
  | "RECORD_UNSUPPORTED"
  | "AI_NOT_CONFIGURED"
  | "WHISPER_NOT_CONFIGURED"

const DRAFT_FIELDS = [
  "name",
  "sku",
  "barcode",
  "price",
  "compare_at_price",
  "stock_quantity",
  "description",
  "category_id",
  "brand_id",
  "is_featured",
  "expiration_date",
] as const

type DraftField = (typeof DRAFT_FIELDS)[number]

const TTS_MUTED_STORAGE_KEY = "marketna:voice-product-entry:tts-muted"
const TTS_PREFERENCE_EVENT = "marketna:voice-product-entry:tts-muted-change"
let inMemoryTtsMutedPreference = false

function subscribeToTtsPreference(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {}
  window.addEventListener("storage", onStoreChange)
  window.addEventListener(TTS_PREFERENCE_EVENT, onStoreChange)
  return () => {
    window.removeEventListener("storage", onStoreChange)
    window.removeEventListener(TTS_PREFERENCE_EVENT, onStoreChange)
  }
}

function getTtsMutedSnapshot(): boolean {
  if (typeof window === "undefined") return false
  try {
    const savedPreference = window.localStorage.getItem(TTS_MUTED_STORAGE_KEY)
    return savedPreference === null
      ? inMemoryTtsMutedPreference
      : savedPreference === "true"
  } catch {
    return inMemoryTtsMutedPreference
  }
}

function hasMediaRecorderSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  )
}

const subscribeToBrowserSupport = () => () => {}

function useMediaRecorderSupport(): boolean {
  return React.useSyncExternalStore(
    subscribeToBrowserSupport,
    hasMediaRecorderSupport,
    () => false
  )
}

export function VoiceProductInput({
  categories,
  brands,
  onApply,
  disabled = false,
}: VoiceProductInputProps) {
  const locale = useLocale()
  const t = useTranslations("VoiceProductEntry")
  const tErrors = useTranslations("ActionErrors")
  const voiceLocale: "ar" | "en" = locale.startsWith("ar") ? "ar" : "en"
  const isRtl = voiceLocale === "ar"

  const [isSessionActive, setIsSessionActive] = React.useState(false)
  const [isRecording, setIsRecording] = React.useState(false)
  const [isStartingAudio, setIsStartingAudio] = React.useState(false)
  const [isTranscribing, setIsTranscribing] = React.useState(false)
  const [isParsing, setIsParsing] = React.useState(false)
  const [isSpeaking, setIsSpeaking] = React.useState(false)
  const [isApplying, setIsApplying] = React.useState(false)
  const [history, setHistory] = React.useState<VoiceMessage[]>([])
  const [draft, setDraft] = React.useState<VoiceProductDraft | null>(null)
  const [notice, setNotice] = React.useState<VoiceNotice | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const isTtsMuted = React.useSyncExternalStore(
    subscribeToTtsPreference,
    getTtsMutedSnapshot,
    () => false
  )

  const historyRef = React.useRef<VoiceMessage[]>([])
  const draftRef = React.useRef<VoiceProductDraft | null>(null)
  const sessionActiveRef = React.useRef(false)
  const sessionIdRef = React.useRef(0)
  const mountedRef = React.useRef(false)
  const recorderRef = React.useRef<MediaRecorder | null>(null)
  const mediaStreamRef = React.useRef<MediaStream | null>(null)
  const audioChunksRef = React.useRef<Blob[]>([])
  const recordTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  )
  const silenceIntervalRef = React.useRef<ReturnType<
    typeof setInterval
  > | null>(null)
  const audioContextRef = React.useRef<AudioContext | null>(null)
  const utteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null)
  const audioElementRef = React.useRef<HTMLAudioElement | null>(null)
  const speechPlaybackTokenRef = React.useRef(0)
  const historyContainerRef = React.useRef<HTMLDivElement | null>(null)
  const recordingRequestRef = React.useRef(0)
  const transcriptionRequestRef = React.useRef(0)
  const isTtsMutedRef = React.useRef(isTtsMuted)
  const isApplyingRef = React.useRef(false)
  const startRecordingRef = React.useRef<() => void>(() => {})
  const mediaRecorderSupported = useMediaRecorderSupport()

  const setConversation = React.useCallback((next: VoiceMessage[]) => {
    const limitedHistory = next.slice(-30)
    historyRef.current = limitedHistory
    setHistory(limitedHistory)
  }, [])

  const categoriesForAi = React.useMemo(
    () =>
      categories.map((category) => ({
        id: category.id,
        name:
          voiceLocale === "ar" && category.name_ar
            ? category.name_ar
            : category.name,
      })),
    [categories, voiceLocale]
  )

  const brandsForAi = React.useMemo(
    () =>
      brands.map((brand) => ({
        id: brand.id,
        name:
          voiceLocale === "ar" && brand.name_ar ? brand.name_ar : brand.name,
      })),
    [brands, voiceLocale]
  )

  const cleanupVoiceActivity = React.useCallback(() => {
    sessionIdRef.current += 1
    recordingRequestRef.current += 1
    transcriptionRequestRef.current += 1
    speechPlaybackTokenRef.current += 1

    if (recordTimeoutRef.current) {
      clearTimeout(recordTimeoutRef.current)
      recordTimeoutRef.current = null
    }
    if (silenceIntervalRef.current) {
      clearInterval(silenceIntervalRef.current)
      silenceIntervalRef.current = null
    }
    const audioContext = audioContextRef.current
    audioContextRef.current = null
    if (audioContext && audioContext.state !== "closed") {
      void audioContext.close()
    }

    const recorder = recorderRef.current
    recorderRef.current = null
    audioChunksRef.current = []
    if (recorder) {
      recorder.ondataavailable = null
      recorder.onerror = null
      recorder.onstop = null
      if (recorder.state !== "inactive") {
        try {
          recorder.stop()
        } catch {
          // The recorder may already have stopped.
        }
      }
    }

    mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
    mediaStreamRef.current = null

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel()
    }
    utteranceRef.current = null
    const audioElement = audioElementRef.current
    audioElementRef.current = null
    if (audioElement) {
      audioElement.onended = null
      audioElement.onerror = null
      audioElement.pause()
      audioElement.removeAttribute("src")
      audioElement.load()
    }
  }, [])

  const endSession = React.useCallback(() => {
    sessionActiveRef.current = false
    cleanupVoiceActivity()
    setIsSessionActive(false)
    setIsRecording(false)
    setIsStartingAudio(false)
    setIsTranscribing(false)
    setIsParsing(false)
    setIsSpeaking(false)
  }, [cleanupVoiceActivity])

  React.useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      sessionActiveRef.current = false
      cleanupVoiceActivity()
    }
  }, [cleanupVoiceActivity])

  React.useEffect(() => {
    isTtsMutedRef.current = isTtsMuted
  }, [isTtsMuted])

  React.useEffect(() => {
    const container = historyContainerRef.current
    if (container) {
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" })
    }
  }, [history])

  const resolveLabel = React.useCallback(
    (items: readonly VoiceReferenceItem[], id: string | null) => {
      if (!id) return null
      const match = items.find((item) => item.id === id)
      if (!match) return null
      return voiceLocale === "ar" && match.name_ar ? match.name_ar : match.name
    },
    [voiceLocale]
  )

  const applyDraft = React.useCallback(async () => {
    const currentDraft = draftRef.current
    if (!currentDraft || isApplyingRef.current) return
    isApplyingRef.current = true
    setIsApplying(true)
    setActionError(null)
    endSession()

    try {
      let references: { category: Category | null; brand: BrandRecord | null } =
        { category: null, brand: null }
      if (currentDraft.new_category_name || currentDraft.new_brand_name) {
        const result = await resolveVoiceProductReferences({
          locale: voiceLocale,
          new_category_name: currentDraft.new_category_name,
          new_brand_name: currentDraft.new_brand_name,
        })
        if (!mountedRef.current) return
        if (!result.success) {
          setActionError(result.error)
          return
        }
        references = result.data
      }

      if (!mountedRef.current) return
      const resolvedDraft: VoiceProductDraft = {
        ...currentDraft,
        category_id: references.category?.id ?? currentDraft.category_id,
        brand_id: references.brand?.id ?? currentDraft.brand_id,
        new_category_name: null,
        new_brand_name: null,
      }
      onApply(resolvedDraft, references)
      draftRef.current = null
      setDraft(null)
      toast.success(t("APPLIED"))
    } catch (error) {
      console.error("[VoiceProductInput] Applying voice draft failed", error)
      if (mountedRef.current) setActionError("UNEXPECTED_ERROR")
    } finally {
      isApplyingRef.current = false
      if (mountedRef.current) setIsApplying(false)
    }
  }, [endSession, onApply, t, voiceLocale])

  const speakReply = React.useCallback(
    (text: string, onFinished: () => void, resumeConversation = true) => {
      const playbackToken = ++speechPlaybackTokenRef.current
      let browserFallbackStarted = false
      const previousAudio = audioElementRef.current
      audioElementRef.current = null
      if (previousAudio) {
        previousAudio.onended = null
        previousAudio.onerror = null
        previousAudio.pause()
        previousAudio.removeAttribute("src")
        previousAudio.load()
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel()
      }
      const finish = () => {
        if (playbackToken !== speechPlaybackTokenRef.current) return
        utteranceRef.current = null
        const audioElement = audioElementRef.current
        audioElementRef.current = null
        if (audioElement) {
          audioElement.onended = null
          audioElement.onerror = null
          audioElement.pause()
          audioElement.removeAttribute("src")
          audioElement.load()
        }
        setIsSpeaking(false)
        if (resumeConversation && sessionActiveRef.current) onFinished()
      }

      const startBrowserSpeech = () => {
        if (
          browserFallbackStarted ||
          playbackToken !== speechPlaybackTokenRef.current
        ) {
          return
        }
        browserFallbackStarted = true
        const audioElement = audioElementRef.current
        audioElementRef.current = null
        if (audioElement) {
          audioElement.onended = null
          audioElement.onerror = null
          audioElement.pause()
          audioElement.removeAttribute("src")
          audioElement.load()
        }
        if (typeof window === "undefined" || !("speechSynthesis" in window)) {
          finish()
          return
        }

        try {
          const utterance = new SpeechSynthesisUtterance(text)
          utterance.lang = voiceLocale === "ar" ? "ar-SA" : "en-US"
          utterance.onend = finish
          utterance.onerror = finish
          utteranceRef.current = utterance
          window.speechSynthesis.speak(utterance)
        } catch (error) {
          console.error("[VoiceProductInput] Speech synthesis failed", error)
          finish()
        }
      }

      if (isTtsMutedRef.current || typeof window === "undefined") {
        finish()
        return
      }

      utteranceRef.current = null
      setIsSpeaking(true)

      void synthesizeVoiceReply({
        text: text.slice(0, 200),
        locale: voiceLocale,
      })
        .then((result) => {
          if (playbackToken !== speechPlaybackTokenRef.current) return
          if (!result.success) {
            startBrowserSpeech()
            return
          }

          const audioElement = new Audio(result.data.audioDataUrl)
          audioElementRef.current = audioElement
          audioElement.onended = finish
          audioElement.onerror = startBrowserSpeech
          void audioElement.play().catch(startBrowserSpeech)
        })
        .catch((error: unknown) => {
          console.error(
            "[VoiceProductInput] Speech playback synthesis failed",
            error
          )
          startBrowserSpeech()
        })
    },
    [voiceLocale]
  )

  const processTranscript = React.useCallback(
    async (transcript: string, sessionId: number) => {
      if (!sessionActiveRef.current || sessionIdRef.current !== sessionId) {
        return
      }

      setIsParsing(true)
      setActionError(null)
      try {
        const result = await parseVoiceProductDraft({
          transcript,
          history: historyRef.current,
          currentDraft: draftRef.current,
          locale: voiceLocale,
          categories: categoriesForAi,
          brands: brandsForAi,
        })

        if (
          !mountedRef.current ||
          !sessionActiveRef.current ||
          sessionIdRef.current !== sessionId
        ) {
          return
        }

        if (!result.success) {
          if (result.error === "VOICE_AI_NOT_CONFIGURED") {
            setNotice("AI_NOT_CONFIGURED")
          } else if (result.error === "VALIDATION_ERROR") {
            setActionError(result.fieldErrors?.transcript?.[0] ?? result.error)
          } else {
            setActionError(result.error)
          }
          endSession()
          return
        }

        const nextDraft = result.data
        draftRef.current = nextDraft.intent === "reset" ? null : nextDraft
        setDraft(draftRef.current)

        if (nextDraft.intent === "reset") {
          setConversation([
            { role: "assistant", content: nextDraft.assistant_reply },
          ])
        } else {
          setConversation([
            ...historyRef.current,
            { role: "user", content: transcript },
            { role: "assistant", content: nextDraft.assistant_reply },
          ])
        }

        speakReply(nextDraft.assistant_reply, () => {
          if (nextDraft.intent === "apply") {
            draftRef.current = nextDraft
            setDraft(nextDraft)
            applyDraft()
          } else {
            startRecordingRef.current()
          }
        })
      } catch (error) {
        if (sessionIdRef.current === sessionId && mountedRef.current) {
          console.error("[VoiceProductInput] Conversation turn failed", error)
          setActionError("UNEXPECTED_ERROR")
          endSession()
        }
      } finally {
        if (mountedRef.current) setIsParsing(false)
      }
    },
    [
      applyDraft,
      brandsForAi,
      categoriesForAi,
      endSession,
      setConversation,
      speakReply,
      voiceLocale,
    ]
  )

  const transcribeAudio = React.useCallback(
    async (audioBlob: Blob, sessionId: number) => {
      const requestId = ++transcriptionRequestRef.current
      setIsTranscribing(true)

      try {
        const mimeType = audioBlob.type || "audio/webm"
        const extension = mimeType.includes("ogg")
          ? "ogg"
          : mimeType.includes("mp4")
            ? "mp4"
            : "webm"
        const formData = new FormData()
        formData.append(
          "audio",
          new File([audioBlob], `voice-entry.${extension}`, { type: mimeType })
        )
        formData.append("locale", voiceLocale)
        categoriesForAi.forEach((category) =>
          formData.append("category", category.name)
        )
        brandsForAi.forEach((brand) => formData.append("brand", brand.name))

        const result = await transcribeVoiceAudio(formData)
        if (
          requestId !== transcriptionRequestRef.current ||
          !mountedRef.current ||
          !sessionActiveRef.current ||
          sessionIdRef.current !== sessionId
        ) {
          return
        }

        if (!result.success) {
          if (result.error === "VOICE_AI_NOT_CONFIGURED") {
            setNotice("WHISPER_NOT_CONFIGURED")
          } else {
            setActionError(result.error)
          }
          endSession()
          return
        }

        await processTranscript(result.data.transcript, sessionId)
      } catch (error) {
        if (
          requestId === transcriptionRequestRef.current &&
          mountedRef.current &&
          sessionIdRef.current === sessionId
        ) {
          console.error("[VoiceProductInput] Audio transcription failed", error)
          setActionError("VOICE_TRANSCRIBE_FAILED")
          endSession()
        }
      } finally {
        if (
          requestId === transcriptionRequestRef.current &&
          mountedRef.current
        ) {
          setIsTranscribing(false)
        }
      }
    },
    [brandsForAi, categoriesForAi, endSession, processTranscript, voiceLocale]
  )

  const startRecording = React.useCallback(async () => {
    if (
      !sessionActiveRef.current ||
      !mountedRef.current ||
      recorderRef.current
    ) {
      return
    }

    if (!hasMediaRecorderSupport()) {
      setNotice("RECORD_UNSUPPORTED")
      endSession()
      return
    }

    const requestId = ++recordingRequestRef.current
    const sessionId = sessionIdRef.current
    setNotice(null)
    setIsStartingAudio(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (
        requestId !== recordingRequestRef.current ||
        !mountedRef.current ||
        !sessionActiveRef.current ||
        sessionIdRef.current !== sessionId
      ) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      const preferredMimeType = [
        "audio/webm;codecs=opus",
        "audio/webm",
        "audio/mp4",
      ].find((mimeType) => MediaRecorder.isTypeSupported(mimeType))
      const options: MediaRecorderOptions = { audioBitsPerSecond: 64_000 }
      if (preferredMimeType) options.mimeType = preferredMimeType

      const recorder = new MediaRecorder(stream, options)
      mediaStreamRef.current = stream
      recorderRef.current = recorder
      audioChunksRef.current = []
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) audioChunksRef.current.push(event.data)
      }
      recorder.onerror = () => {
        setNotice("RECORD_UNSUPPORTED")
        endSession()
      }
      recorder.onstop = () => {
        if (recordTimeoutRef.current) {
          clearTimeout(recordTimeoutRef.current)
          recordTimeoutRef.current = null
        }
        if (silenceIntervalRef.current) {
          clearInterval(silenceIntervalRef.current)
          silenceIntervalRef.current = null
        }
        const audioContext = audioContextRef.current
        audioContextRef.current = null
        if (audioContext && audioContext.state !== "closed") {
          void audioContext.close()
        }
        const chunks = audioChunksRef.current
        audioChunksRef.current = []
        recorderRef.current = null
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
        mediaStreamRef.current = null
        if (
          !mountedRef.current ||
          !sessionActiveRef.current ||
          sessionIdRef.current !== sessionId
        ) {
          return
        }

        setIsRecording(false)
        const blob = new Blob(chunks, {
          type:
            recorder.mimeType || chunks.find((chunk) => chunk.type)?.type || "",
        })
        if (blob.size === 0) {
          setActionError("VOICE_TRANSCRIBE_FAILED")
          endSession()
          return
        }
        void transcribeAudio(blob, sessionId)
      }

      recorder.start()
      setIsRecording(true)
      try {
        const audioContext = new AudioContext()
        audioContextRef.current = audioContext
        const analyser = audioContext.createAnalyser()
        analyser.fftSize = 512
        audioContext.createMediaStreamSource(stream).connect(analyser)
        const samples = new Uint8Array(analyser.fftSize)
        let hasDetectedSpeech = false
        let lastSoundAt = Date.now()
        if (audioContext.state === "suspended") {
          void audioContext
            .resume()
            .catch((error) =>
              console.error(
                "[VoiceProductInput] Could not resume audio analysis",
                error
              )
            )
        }
        silenceIntervalRef.current = setInterval(() => {
          if (recorderRef.current !== recorder) return
          analyser.getByteTimeDomainData(samples)
          let sumSquares = 0
          for (const sample of samples) {
            const amplitude = (sample - 128) / 128
            sumSquares += amplitude * amplitude
          }
          const volume = Math.sqrt(sumSquares / samples.length)
          if (volume >= 0.025) {
            hasDetectedSpeech = true
            lastSoundAt = Date.now()
          } else if (hasDetectedSpeech && Date.now() - lastSoundAt >= 1_700) {
            recorder.stop()
          }
        }, 200)
      } catch (error) {
        console.error(
          "[VoiceProductInput] Speech-end detection unavailable",
          error
        )
        const audioContext = audioContextRef.current
        audioContextRef.current = null
        if (audioContext && audioContext.state !== "closed") {
          void audioContext.close()
        }
      }
      recordTimeoutRef.current = setTimeout(() => {
        if (recorderRef.current === recorder && recorder.state !== "inactive") {
          recorder.stop()
        }
      }, 40_000)
    } catch (error) {
      if (
        requestId === recordingRequestRef.current &&
        mountedRef.current &&
        sessionActiveRef.current
      ) {
        setNotice(
          error instanceof DOMException && error.name === "NotAllowedError"
            ? "MIC_DENIED"
            : "RECORD_UNSUPPORTED"
        )
        endSession()
      }
    } finally {
      if (requestId === recordingRequestRef.current && mountedRef.current) {
        setIsStartingAudio(false)
      }
    }
  }, [endSession, transcribeAudio])

  React.useEffect(() => {
    startRecordingRef.current = () => {
      void startRecording()
    }
  }, [startRecording])

  const startSession = React.useCallback(() => {
    if (!mediaRecorderSupported) {
      setNotice("RECORD_UNSUPPORTED")
      return
    }

    cleanupVoiceActivity()
    sessionActiveRef.current = true
    const greetings = [
      t("GREETING_ONE"),
      t("GREETING_TWO"),
      t("GREETING_THREE"),
    ]
    const greeting = greetings[Math.floor(Math.random() * greetings.length)]
    setNotice(null)
    setActionError(null)
    draftRef.current = null
    setDraft(null)
    setConversation([{ role: "assistant", content: greeting }])
    setIsSessionActive(true)
    speakReply(greeting, () => startRecordingRef.current())
  }, [
    cleanupVoiceActivity,
    mediaRecorderSupported,
    setConversation,
    speakReply,
    t,
  ])

  const handleToggleSession = () => {
    if (isSessionActive) endSession()
    else startSession()
  }

  const handleToggleTts = () => {
    const muted = !isTtsMutedRef.current
    inMemoryTtsMutedPreference = muted
    isTtsMutedRef.current = muted
    try {
      window.localStorage.setItem(TTS_MUTED_STORAGE_KEY, String(muted))
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
    window.dispatchEvent(new Event(TTS_PREFERENCE_EVENT))

    if (muted) {
      speechPlaybackTokenRef.current += 1
      if ("speechSynthesis" in window) window.speechSynthesis.cancel()
      utteranceRef.current = null
      const audioElement = audioElementRef.current
      audioElementRef.current = null
      if (audioElement) {
        audioElement.onended = null
        audioElement.onerror = null
        audioElement.pause()
        audioElement.removeAttribute("src")
        audioElement.load()
      }
      setIsSpeaking(false)
      if (sessionActiveRef.current) startRecordingRef.current()
    }
  }

  const renderValue = (field: DraftField): string | null => {
    if (!draft) return null

    switch (field) {
      case "category_id":
        return resolveLabel(categories, draft.category_id)
      case "brand_id":
        return resolveLabel(brands, draft.brand_id)
      case "is_featured":
        return draft.is_featured === null
          ? null
          : t(draft.is_featured ? "FEATURED" : "REGULAR")
      case "price":
      case "compare_at_price":
        return draft[field] === null
          ? null
          : draft[field].toLocaleString(locale, {
              maximumFractionDigits: 2,
            })
      case "stock_quantity":
        return draft.stock_quantity === null
          ? null
          : draft.stock_quantity.toLocaleString(locale)
      default:
        return draft[field]
    }
  }

  const noticeText = notice ? t(notice) : null
  const uncertainFields = draft?.uncertain_fields ?? []

  return (
    <section
      aria-labelledby="voice-product-entry-title"
      className="rounded-xl border border-border bg-card p-4 shadow-xs sm:p-5"
      dir={isRtl ? "rtl" : "ltr"}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2">
          <span className="mt-0.5 flex size-7 items-center justify-center rounded-lg bg-secondary text-primary">
            <SparklesIcon className="size-4" aria-hidden="true" />
          </span>
          <div className="space-y-0.5">
            <h2
              id="voice-product-entry-title"
              className="text-sm font-semibold text-card-foreground"
            >
              {t("DIALOG_TITLE")}
            </h2>
            <p className="max-w-prose text-xs text-muted-foreground">
              {t("DIALOG_DESCRIPTION")}
            </p>
          </div>
        </div>

        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-8 cursor-pointer"
          aria-label={t(isTtsMuted ? "TTS_UNMUTE" : "TTS_MUTE")}
          aria-pressed={isTtsMuted}
          onClick={handleToggleTts}
          disabled={disabled}
        >
          {isTtsMuted ? (
            <VolumeXIcon className="size-4" aria-hidden="true" />
          ) : (
            <Volume2Icon className="size-4" aria-hidden="true" />
          )}
        </Button>
      </div>

      <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
        {notice && (
          <Alert variant="destructive">
            <AlertCircleIcon className="size-4" aria-hidden="true" />
            <AlertTitle>
              {notice === "WHISPER_NOT_CONFIGURED" ||
              notice === "AI_NOT_CONFIGURED"
                ? t("NOT_CONFIGURED_TITLE")
                : t("VOICE_ERROR_TITLE")}
            </AlertTitle>
            <AlertDescription className="text-xs">
              {notice === "WHISPER_NOT_CONFIGURED" ||
              notice === "AI_NOT_CONFIGURED"
                ? t("NOT_CONFIGURED_DESCRIPTION")
                : noticeText}
            </AlertDescription>
          </Alert>
        )}

        {actionError && (
          <Alert variant="destructive">
            <AlertCircleIcon className="size-4" aria-hidden="true" />
            <AlertTitle>{tErrors("UNEXPECTED_ERROR")}</AlertTitle>
            <AlertDescription className="text-xs">
              {tErrors(getActionErrorKey(actionError))}
            </AlertDescription>
          </Alert>
        )}

        {history.length > 0 && (
          <Card
            ref={historyContainerRef}
            className="flex max-h-64 w-full flex-col gap-2.5 overflow-y-auto overscroll-contain px-3 py-2.5"
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            dir={isRtl ? "rtl" : "ltr"}
          >
            {history.map((message, index) => {
              const isAssistant = message.role === "assistant"

              return (
                <div
                  key={`${index}-${message.role}`}
                  className={cn(
                    "flex w-full min-w-0 shrink-0 flex-col gap-1",
                    isAssistant ? "items-start" : "items-end"
                  )}
                >
                  <span className="px-1 text-[10px] font-medium text-muted-foreground">
                    {t(isAssistant ? "ASSISTANT_LABEL" : "USER_LABEL")}
                  </span>

                  <div
                    className={cn(
                      "flex max-w-[85%] min-w-0 items-center gap-1.5 rounded-2xl px-3.5 py-2 text-xs leading-relaxed break-words",
                      isAssistant
                        ? "rounded-ss-xs bg-muted text-foreground"
                        : "rounded-se-xs bg-primary text-primary-foreground"
                    )}
                  >
                    <p className="min-w-0 flex-1 whitespace-pre-line">
                      {message.content}
                    </p>

                    {isAssistant && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-6 shrink-0 cursor-pointer rounded-full text-muted-foreground hover:bg-background/70 hover:text-foreground"
                        aria-label={t("REPLAY_REPLY")}
                        title={t("REPLAY_REPLY")}
                        disabled={isSessionActive || isSpeaking || disabled}
                        onClick={() =>
                          speakReply(message.content, () => {}, false)
                        }
                      >
                        <PlayIcon className="size-3" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </div>
              )
            })}
          </Card>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={isSessionActive ? "destructive" : "outline"}
            size="sm"
            className="cursor-pointer gap-1.5 text-xs"
            onClick={handleToggleSession}
            disabled={disabled || isApplying}
            aria-pressed={isSessionActive}
          >
            {isSessionActive ? (
              <SquareIcon className="size-3.5" aria-hidden="true" />
            ) : (
              <MicIcon className="size-3.5" aria-hidden="true" />
            )}
            {isSessionActive ? t("VOICE_END") : t("VOICE_START")}
          </Button>

          {draft && (
            <Button
              type="button"
              size="sm"
              className="cursor-pointer gap-1.5 text-xs"
              onClick={applyDraft}
              disabled={
                disabled ||
                !draft ||
                isParsing ||
                isTranscribing ||
                isApplying
              }
            >
              <CheckIcon className="size-3.5" aria-hidden="true" />
              {t("STOP_APPLY_NOW")}
            </Button>
          )}

          {(isRecording ||
            isStartingAudio ||
            isTranscribing ||
            isParsing ||
            isSpeaking ||
            isApplying) && (
            <span
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
              aria-live="polite"
            >
              {isRecording ? (
                <>
                  <span className="size-1.5 animate-pulse rounded-full bg-destructive" />
                  {t("LISTENING")}
                </>
              ) : (
                <>
                  <LoaderCircleIcon
                    className="size-3.5 animate-spin"
                    aria-hidden="true"
                  />
                  {t(
                    isTranscribing
                      ? "TRANSCRIBING"
                      : isParsing
                        ? "THINKING"
                        : isSpeaking
                          ? "SPEAKING"
                          : isApplying
                            ? "APPLYING"
                            : "STARTING_AUDIO"
                  )}
                </>
              )}
            </span>
          )}
        </div>

        {draft && (
          <div className="space-y-3 rounded-lg border border-border/70 bg-muted/20 p-3 sm:p-4">
            <div className="space-y-0.5">
              <h3 className="text-xs font-semibold text-foreground">
                {t("PREVIEW_TITLE")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {t("PREVIEW_DESCRIPTION")}
              </p>
            </div>

            {(draft.new_category_name || draft.new_brand_name) && (
              <div className="flex flex-wrap gap-2">
                {draft.new_category_name && (
                  <Badge variant="secondary">
                    {t("PENDING_CATEGORY", {
                      name: draft.new_category_name,
                    })}
                  </Badge>
                )}
                {draft.new_brand_name && (
                  <Badge variant="secondary">
                    {t("PENDING_BRAND", { name: draft.new_brand_name })}
                  </Badge>
                )}
              </div>
            )}

            <dl className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DRAFT_FIELDS.map((field) => {
                const value = renderValue(field)
                const isUncertain = uncertainFields.includes(field)

                return (
                  <div
                    key={field}
                    className={cn(
                      "rounded-md border px-2.5 py-2",
                      isUncertain
                        ? "border-amber-500/50 bg-amber-500/10"
                        : "border-border/60 bg-background"
                    )}
                  >
                    <dt className="flex items-center justify-between gap-2 text-[11px] font-medium text-muted-foreground">
                      <span>{t(`FIELDS.${field}`)}</span>
                      {isUncertain && (
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                          {t("UNCERTAIN_TITLE")}
                        </span>
                      )}
                    </dt>
                    <dd
                      className={cn(
                        "mt-0.5 truncate text-xs",
                        value ? "text-foreground" : "text-muted-foreground/70"
                      )}
                      title={value ?? undefined}
                    >
                      {value ?? "—"}
                    </dd>
                  </div>
                )
              })}
            </dl>

            {uncertainFields.length > 0 && (
              <p className="text-xs text-amber-700 dark:text-amber-400">
                {t("UNCERTAIN_HINT", {
                  fields: uncertainFields
                    .map((field) => t(`FIELDS.${field}`))
                    .join(isRtl ? "، " : ", "),
                })}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
