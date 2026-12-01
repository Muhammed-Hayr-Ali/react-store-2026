/**
 * @file components/dashboard/product/voice-product-input.tsx
 * @role Client panel for Voice Product Entry: records audio for Groq Whisper,
 *       falls back to browser speech recognition or typed text, speaks a draft
 *       summary, and accepts voice confirmation commands. Never submits the
 *       product form and never writes to the database.
 * @inputs `categories` / `brands` — `{ id, name, name_ar? }` lists forwarded to the
 *         AI so it can resolve ids safely; `onApply(draft)` — invoked when the
 *         admin accepts the draft; `disabled` — locks the panel while the product
 *         form is submitting.
 * @outputs Rendered panel (transcript editor, record/parse controls, draft
 *          preview with uncertain fields highlighted). Side effects: records
 *          and transcribes audio, uses browser speech APIs, calls server actions,
 *          and shows toasts.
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
  SparklesIcon,
  SquareIcon,
  Volume2Icon,
  VolumeXIcon,
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import {
  parseVoiceProductDraft,
  transcribeVoiceAudio,
} from "@/lib/actions/products"
import type { VoiceProductDraft } from "@/lib/actions/products/types"

// ============================================================================
// أنواع Web Speech API (غير مشمولة في lib.dom)
// ============================================================================

interface SpeechResultAlternativeLike {
  transcript: string
}

interface SpeechResultLike {
  readonly isFinal: boolean
  readonly length: number
  [index: number]: SpeechResultAlternativeLike
}

interface SpeechResultListLike {
  readonly length: number
  [index: number]: SpeechResultLike
}

interface SpeechResultEventLike {
  readonly resultIndex: number
  readonly results: SpeechResultListLike
}

interface SpeechErrorEventLike {
  readonly error: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  start(): void
  stop(): void
  abort(): void
  onresult: ((event: SpeechResultEventLike) => void) | null
  onerror: ((event: SpeechErrorEventLike) => void) | null
  onend: (() => void) | null
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike

declare global {
  interface Window {
    SpeechRecognition?: SpeechRecognitionConstructor
    webkitSpeechRecognition?: SpeechRecognitionConstructor
  }
}

// ============================================================================
// Props
// ============================================================================

/** مرجع خفيف (تصنيف/علامة) يُمرَّر للنموذج ليربط الاسم بالمعرّف */
export interface VoiceReferenceItem {
  id: string
  name: string
  name_ar?: string | null
}

interface VoiceProductInputProps {
  categories: readonly VoiceReferenceItem[]
  brands: readonly VoiceReferenceItem[]
  onApply: (draft: VoiceProductDraft) => void
  disabled?: boolean
}

/** الحقول المعروضة في بطاقة المسودة، بترتيب النموذج */
const DRAFT_FIELDS = [
  "name",
  "sku",
  "price",
  "compare_at_price",
  "stock_quantity",
  "description",
  "category_id",
  "brand_id",
] as const

type DraftField = (typeof DRAFT_FIELDS)[number]

type VoiceNotice =
  | "MIC_DENIED"
  | "RECORD_UNSUPPORTED"
  | "NOT_CONFIGURED"
  | "WHISPER_NOT_CONFIGURED"

type RecognitionPurpose = "dictation" | "confirmation"

const CONFIRM_COMMANDS = [
  "اعتمد",
  "موافق",
  "نعم",
  "طبق",
  "تم",
  "confirm",
  "yes",
  "apply",
]

const RETRY_COMMANDS = [
  "أعد",
  "إعادة",
  "لا",
  "إلغاء",
  "retry",
  "again",
  "no",
  "cancel",
]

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

function normalizeVoiceCommand(command: string): string[] {
  return command
    .toLocaleLowerCase()
    .replace(/[.,!?،؛:؟]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
}

function hasMediaRecorderSupport(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof MediaRecorder !== "undefined" &&
    typeof navigator.mediaDevices?.getUserMedia === "function"
  )
}

function getSpeechRecognition(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null
  return window.SpeechRecognition ?? window.webkitSpeechRecognition ?? null
}

/** الاشتراك لا يحتاج مصدراً خارجياً: دعم المتصفح لا يتغيّر أثناء الجلسة */
const subscribeToSpeechSupport = () => () => {}

/**
 * يقرأ دعم المتصفح دون `setState` داخل effect (يمنع تعارض الترطيب):
 * الخادم يفترض عدم الدعم، والعميل يعيد التقييم بعد الترطيب.
 */
function useSpeechSupport(): boolean {
  return React.useSyncExternalStore(
    subscribeToSpeechSupport,
    () => getSpeechRecognition() !== null,
    () => false
  )
}

function useMediaRecorderSupport(): boolean {
  return React.useSyncExternalStore(
    subscribeToSpeechSupport,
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

  const [isOpen, setIsOpen] = React.useState(false)
  const [recordingMode, setRecordingMode] = React.useState<
    "audio" | "speech" | null
  >(null)
  const [isStartingAudio, setIsStartingAudio] = React.useState(false)
  const [isTranscribing, setIsTranscribing] = React.useState(false)
  const [isListeningForConfirmation, setIsListeningForConfirmation] =
    React.useState(false)
  const isTtsMuted = React.useSyncExternalStore(
    subscribeToTtsPreference,
    getTtsMutedSnapshot,
    () => false
  )
  const [transcript, setTranscript] = React.useState("")
  const [interim, setInterim] = React.useState("")
  const [isParsing, startParsing] = React.useTransition()
  const [draft, setDraft] = React.useState<VoiceProductDraft | null>(null)
  const [notice, setNotice] = React.useState<VoiceNotice | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [fieldError, setFieldError] = React.useState<string | null>(null)

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null)
  const recognitionPurposeRef = React.useRef<RecognitionPurpose | null>(null)
  const recorderRef = React.useRef<MediaRecorder | null>(null)
  const mediaStreamRef = React.useRef<MediaStream | null>(null)
  const audioChunksRef = React.useRef<Blob[]>([])
  const recordTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  )
  const confirmationTimeoutRef =
    React.useRef<ReturnType<typeof setTimeout> | null>(null)
  const restartTimeoutRef = React.useRef<ReturnType<typeof setTimeout> | null>(
    null
  )
  const utteranceRef = React.useRef<SpeechSynthesisUtterance | null>(null)
  const transcriptionSequenceRef = React.useRef(0)
  const recordingRequestSequenceRef = React.useRef(0)
  const isOpenRef = React.useRef(isOpen)
  const draftRef = React.useRef(draft)
  const isTtsMutedRef = React.useRef(isTtsMuted)
  const isMountedRef = React.useRef(false)
  const handleApplyRef = React.useRef<() => void>(() => {})
  const startRecordingRef = React.useRef<() => void>(() => {})
  const startSpeechRecognitionRef = React.useRef<
    (preserveNotice?: boolean) => void
  >(() => {})
  const isSpeechSupported = useSpeechSupport()
  const isMediaRecorderSupported = useMediaRecorderSupport()
  const isRecording = recordingMode !== null

  const disposeVoiceActivity = React.useCallback(() => {
    transcriptionSequenceRef.current += 1
    recordingRequestSequenceRef.current += 1

    if (recordTimeoutRef.current) {
      clearTimeout(recordTimeoutRef.current)
      recordTimeoutRef.current = null
    }
    if (confirmationTimeoutRef.current) {
      clearTimeout(confirmationTimeoutRef.current)
      confirmationTimeoutRef.current = null
    }
    if (restartTimeoutRef.current) {
      clearTimeout(restartTimeoutRef.current)
      restartTimeoutRef.current = null
    }

    const recognition = recognitionRef.current
    recognitionRef.current = null
    recognitionPurposeRef.current = null
    if (recognition) {
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        recognition.abort()
      } catch {
        // The recognition may already have stopped.
      }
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
  }, [])

  const cancelVoiceActivity = React.useCallback(() => {
    disposeVoiceActivity()
    setRecordingMode(null)
    setIsStartingAudio(false)
    setIsTranscribing(false)
    setIsListeningForConfirmation(false)
    setInterim("")
  }, [disposeVoiceActivity])

  React.useEffect(() => {
    isMountedRef.current = true
    return () => {
      isMountedRef.current = false
      disposeVoiceActivity()
    }
  }, [disposeVoiceActivity])

  React.useEffect(() => {
    isTtsMutedRef.current = isTtsMuted
  }, [isTtsMuted])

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

  const resolveLabel = React.useCallback(
    (items: readonly VoiceReferenceItem[], id: string | null) => {
      if (!id) return null
      const match = items.find((item) => item.id === id)
      if (!match) return null
      return voiceLocale === "ar" && match.name_ar ? match.name_ar : match.name
    },
    [voiceLocale]
  )

  const startConfirmationListener = React.useCallback(() => {
    const Recognition = getSpeechRecognition()
    if (!Recognition || !isOpenRef.current || !draftRef.current) return

    const recognition = new Recognition()
    recognition.lang = voiceLocale === "ar" ? "ar-SA" : "en-US"
    recognition.continuous = false
    recognition.interimResults = true

    const finish = (abort: boolean) => {
      if (confirmationTimeoutRef.current) {
        clearTimeout(confirmationTimeoutRef.current)
        confirmationTimeoutRef.current = null
      }
      if (recognitionRef.current === recognition) {
        recognitionRef.current = null
        recognitionPurposeRef.current = null
      }
      recognition.onresult = null
      recognition.onerror = null
      recognition.onend = null
      try {
        if (abort) recognition.abort()
        else recognition.stop()
      } catch {
        // The listener may already have stopped.
      }
      setIsListeningForConfirmation(false)
    }

    recognition.onresult = (event) => {
      const finalChunks: string[] = []
      for (let index = event.resultIndex; index < event.results.length; index += 1) {
        const result = event.results[index]
        if (result.isFinal) finalChunks.push(result[0]?.transcript ?? "")
      }
      const words = normalizeVoiceCommand(finalChunks.join(" "))
      if (words.some((word) => RETRY_COMMANDS.includes(word))) {
        finish(true)
        draftRef.current = null
        setDraft(null)
        setTranscript("")
        setInterim("")
        setFieldError(null)
        setActionError(null)
        setNotice(null)
        restartTimeoutRef.current = setTimeout(() => {
          restartTimeoutRef.current = null
          if (isOpenRef.current) startRecordingRef.current()
        }, 150)
        return
      }
      if (words.some((word) => CONFIRM_COMMANDS.includes(word))) {
        finish(false)
        handleApplyRef.current()
      }
    }

    recognition.onerror = () => finish(true)
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return
      recognitionRef.current = null
      recognitionPurposeRef.current = null
      if (confirmationTimeoutRef.current) {
        clearTimeout(confirmationTimeoutRef.current)
        confirmationTimeoutRef.current = null
      }
      setIsListeningForConfirmation(false)
    }

    recognitionRef.current = recognition
    recognitionPurposeRef.current = "confirmation"
    setIsListeningForConfirmation(true)
    try {
      recognition.start()
      confirmationTimeoutRef.current = setTimeout(
        () => recognition.stop(),
        6_000
      )
    } catch {
      finish(true)
    }
  }, [voiceLocale])

  const speakSummary = React.useCallback(
    (voiceDraft: VoiceProductDraft) => {
      if (
        isTtsMutedRef.current ||
        !isOpenRef.current ||
        typeof window === "undefined" ||
        !("speechSynthesis" in window)
      ) {
        return
      }

      window.speechSynthesis.cancel()
      const notSpecified = t("SUMMARY_VALUE_UNSPECIFIED")
      const utterance = new SpeechSynthesisUtterance(
        t("SPOKEN_SUMMARY_TEMPLATE", {
          name: voiceDraft.name ?? notSpecified,
          price:
            voiceDraft.price === null
              ? notSpecified
              : voiceDraft.price.toLocaleString(locale, {
                  maximumFractionDigits: 2,
                }),
          stock:
            voiceDraft.stock_quantity === null
              ? notSpecified
              : voiceDraft.stock_quantity.toLocaleString(locale),
          uncertain: voiceDraft.uncertain_fields.length
            ? t("SUMMARY_UNCERTAIN_NOTE")
            : "",
        })
      )
      utterance.lang = voiceLocale === "ar" ? "ar-SA" : "en-US"
      utterance.onend = () => {
        if (utteranceRef.current !== utterance) return
        utteranceRef.current = null
        if (
          isOpenRef.current &&
          draftRef.current &&
          !isTtsMutedRef.current
        ) {
          startConfirmationListener()
        }
      }
      utterance.onerror = () => {
        if (utteranceRef.current === utterance) utteranceRef.current = null
      }
      utteranceRef.current = utterance
      window.speechSynthesis.speak(utterance)
    },
    [locale, startConfirmationListener, t, voiceLocale]
  )

  const handleParse = React.useCallback(
    (transcriptOverride?: string) => {
      const text = (transcriptOverride ?? transcript).trim()

      if (!text) {
        setFieldError(t("EMPTY_TRANSCRIPT"))
        return
      }

      cancelVoiceActivity()
      setFieldError(null)
      setActionError(null)
      setNotice(null)

      startParsing(async () => {
        try {
          const result = await parseVoiceProductDraft({
            transcript: text,
            locale: voiceLocale,
            categories: categoriesForAi,
            brands: brandsForAi,
          })

          if (result.success) {
            draftRef.current = result.data
            setDraft(result.data)
            speakSummary(result.data)
            return
          }

          draftRef.current = null
          setDraft(null)

          if (result.error === "VALIDATION_ERROR") {
            setFieldError(
              tErrors(
                getActionErrorKey(
                  result.fieldErrors?.transcript?.[0] ?? result.error
                )
              )
            )
            return
          }

          if (result.error === "VOICE_AI_NOT_CONFIGURED") {
            setNotice("NOT_CONFIGURED")
            return
          }

          setActionError(result.error)
        } catch (error) {
          console.error("[VoiceProductInput] Unexpected parse failure", error)
          setActionError("UNEXPECTED_ERROR")
        }
      })
    },
    [
      brandsForAi,
      cancelVoiceActivity,
      categoriesForAi,
      speakSummary,
      startParsing,
      t,
      tErrors,
      transcript,
      voiceLocale,
    ]
  )

  const transcribeAudio = React.useCallback(
    async (audioBlob: Blob) => {
      const sequence = ++transcriptionSequenceRef.current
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

        const result = await transcribeVoiceAudio(formData)
        if (
          sequence !== transcriptionSequenceRef.current ||
          !isMountedRef.current ||
          !isOpenRef.current
        ) {
          return
        }

        if (!result.success) {
          if (result.error === "VOICE_AI_NOT_CONFIGURED") {
            setNotice("WHISPER_NOT_CONFIGURED")
            startSpeechRecognitionRef.current(true)
            return
          }
          setActionError(result.error)
          return
        }

        setTranscript(result.data.transcript)
        handleParse(result.data.transcript)
      } catch {
        if (
          sequence === transcriptionSequenceRef.current &&
          isMountedRef.current
        ) {
          setActionError("VOICE_TRANSCRIBE_FAILED")
        }
      } finally {
        if (
          sequence === transcriptionSequenceRef.current &&
          isMountedRef.current
        ) {
          setIsTranscribing(false)
        }
      }
    },
    [handleParse, voiceLocale]
  )

  const startSpeechRecognition = React.useCallback(
    (preserveNotice = false) => {
      const Recognition = getSpeechRecognition()
      if (!Recognition) {
        if (!preserveNotice) setNotice("RECORD_UNSUPPORTED")
        return
      }

      const recognition = new Recognition()
      recognition.lang = voiceLocale === "ar" ? "ar-SA" : "en-US"
      recognition.continuous = true
      recognition.interimResults = true

      recognition.onresult = (event) => {
        const finalChunks: string[] = []
        let interimText = ""
        for (
          let index = event.resultIndex;
          index < event.results.length;
          index += 1
        ) {
          const result = event.results[index]
          const chunk = result[0]?.transcript ?? ""
          if (result.isFinal) finalChunks.push(chunk)
          else interimText += chunk
        }

        if (finalChunks.length > 0) {
          setTranscript((previous) =>
            [previous, finalChunks.join(" ")].filter(Boolean).join(" ").trim()
          )
        }
        setInterim(interimText)
      }

      recognition.onerror = (event) => {
        if (recognitionRef.current !== recognition) return
        setRecordingMode(null)
        setInterim("")
        if (
          event.error === "not-allowed" ||
          event.error === "service-not-allowed"
        ) {
          setNotice("MIC_DENIED")
        } else {
          setNotice("RECORD_UNSUPPORTED")
        }
      }

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return
        recognitionRef.current = null
        recognitionPurposeRef.current = null
        setRecordingMode(null)
        setInterim("")
      }

      if (!preserveNotice) setNotice(null)
      recognitionRef.current = recognition
      recognitionPurposeRef.current = "dictation"
      try {
        recognition.start()
        setRecordingMode("speech")
      } catch {
        recognitionRef.current = null
        recognitionPurposeRef.current = null
        setNotice("RECORD_UNSUPPORTED")
      }
    },
    [voiceLocale]
  )

  const startAudioRecording = React.useCallback(async () => {
    const sequence = ++recordingRequestSequenceRef.current
    setIsStartingAudio(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (
        sequence !== recordingRequestSequenceRef.current ||
        !isMountedRef.current ||
        !isOpenRef.current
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
        disposeVoiceActivity()
        if (isMountedRef.current) {
          setRecordingMode(null)
          setNotice("RECORD_UNSUPPORTED")
        }
      }
      recorder.onstop = () => {
        if (recordTimeoutRef.current) {
          clearTimeout(recordTimeoutRef.current)
          recordTimeoutRef.current = null
        }
        const chunks = audioChunksRef.current
        audioChunksRef.current = []
        recorderRef.current = null
        mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
        mediaStreamRef.current = null
        if (!isMountedRef.current || !isOpenRef.current) return

        setRecordingMode(null)
        if (chunks.length > 0) {
          const mimeType =
            recorder.mimeType || chunks.find((chunk) => chunk.type)?.type || ""
          const audioBlob = new Blob(chunks, { type: mimeType })
          if (audioBlob.size > 0) {
            void transcribeAudio(audioBlob)
          } else {
            setActionError("VOICE_TRANSCRIBE_FAILED")
          }
        } else {
          setActionError("VOICE_TRANSCRIBE_FAILED")
        }
      }

      recorder.start()
      setRecordingMode("audio")
      recordTimeoutRef.current = setTimeout(() => {
        if (recorderRef.current === recorder && recorder.state !== "inactive") {
          recorder.stop()
        }
      }, 40_000)
    } catch (error) {
      mediaStreamRef.current?.getTracks().forEach((track) => track.stop())
      mediaStreamRef.current = null
      if (
        sequence !== recordingRequestSequenceRef.current ||
        !isMountedRef.current
      ) {
        return
      }
      recorderRef.current = null
      setRecordingMode(null)
      setNotice(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "MIC_DENIED"
          : "RECORD_UNSUPPORTED"
      )
    } finally {
      if (
        sequence === recordingRequestSequenceRef.current &&
        isMountedRef.current
      ) {
        setIsStartingAudio(false)
      }
    }
  }, [disposeVoiceActivity, transcribeAudio])

  const handleToggleRecording = React.useCallback(() => {
    if (recordingMode) {
      if (recordingMode === "audio") {
        const recorder = recorderRef.current
        if (recordTimeoutRef.current) {
          clearTimeout(recordTimeoutRef.current)
          recordTimeoutRef.current = null
        }
        if (recorder && recorder.state !== "inactive") {
          try {
            recorder.stop()
          } catch {
            disposeVoiceActivity()
            setRecordingMode(null)
            setNotice("RECORD_UNSUPPORTED")
          }
        }
      } else {
        recognitionRef.current?.stop()
      }
      return
    }

    cancelVoiceActivity()
    setNotice(null)
    setActionError(null)
    setFieldError(null)
    setInterim("")

    if (isMediaRecorderSupported) {
      void startAudioRecording()
    } else if (isSpeechSupported) {
      startSpeechRecognition()
    } else {
      setNotice("RECORD_UNSUPPORTED")
    }
  }, [
    cancelVoiceActivity,
    disposeVoiceActivity,
    isMediaRecorderSupported,
    isSpeechSupported,
    recordingMode,
    startAudioRecording,
    startSpeechRecognition,
  ])

  const handleApply = React.useCallback(() => {
    const currentDraft = draftRef.current
    if (!currentDraft) return
    cancelVoiceActivity()
    onApply(currentDraft)
    toast.success(t("APPLIED"))
  }, [cancelVoiceActivity, onApply, t])

  const handleTogglePanel = () => {
    const nextOpen = !isOpenRef.current
    isOpenRef.current = nextOpen
    if (!nextOpen) cancelVoiceActivity()
    setIsOpen(nextOpen)
  }

  const handleToggleTts = () => {
    cancelVoiceActivity()
    const muted = !isTtsMutedRef.current
    inMemoryTtsMutedPreference = muted
    isTtsMutedRef.current = muted
    try {
      window.localStorage.setItem(TTS_MUTED_STORAGE_KEY, String(muted))
    } catch {
      // Storage can be unavailable in private browsing contexts.
    }
    window.dispatchEvent(new Event(TTS_PREFERENCE_EVENT))
  }

  React.useEffect(() => {
    handleApplyRef.current = handleApply
    startRecordingRef.current = handleToggleRecording
    startSpeechRecognitionRef.current = startSpeechRecognition
  }, [handleApply, handleToggleRecording, startSpeechRecognition])

  const renderValue = (field: DraftField): string | null => {
    if (!draft) return null

    switch (field) {
      case "category_id":
        return resolveLabel(categories, draft.category_id)
      case "brand_id":
        return resolveLabel(brands, draft.brand_id)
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

  const uncertainFields = draft?.uncertain_fields ?? []
  const noticeText = notice && notice !== "NOT_CONFIGURED" ? t(notice) : null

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

        <div className="flex shrink-0 items-center gap-1">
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
          <Button
            type="button"
            variant={isOpen ? "secondary" : "outline"}
            size="sm"
            className="cursor-pointer gap-1.5 text-xs"
            aria-expanded={isOpen}
            aria-controls="voice-product-entry-body"
            aria-label={t("TRIGGER_ARIA")}
            onClick={handleTogglePanel}
            disabled={disabled}
          >
            <MicIcon className="size-3.5" aria-hidden="true" />
            {t("TRIGGER")}
          </Button>
        </div>
      </div>

      {isOpen && (
        <div
          id="voice-product-entry-body"
          className="mt-4 space-y-4 border-t border-border/60 pt-4"
        >
          {notice === "NOT_CONFIGURED" && (
            <Alert variant="destructive">
              <AlertCircleIcon className="size-4" aria-hidden="true" />
              <AlertTitle>{t("NOT_CONFIGURED_TITLE")}</AlertTitle>
              <AlertDescription className="text-xs">
                {t("NOT_CONFIGURED_DESCRIPTION")}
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

          {noticeText && (
            <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              {noticeText}
            </p>
          )}

          <Field data-invalid={Boolean(fieldError)}>
            <FieldLabel
              htmlFor="voice-product-transcript"
              className="text-xs"
            >
              {t("TRANSCRIPT_LABEL")}
            </FieldLabel>

            <Textarea
              id="voice-product-transcript"
              value={interim ? `${transcript} ${interim}`.trim() : transcript}
              onChange={(event) => {
                cancelVoiceActivity()
                setTranscript(event.target.value)
                setInterim("")
                if (fieldError) setFieldError(null)
              }}
              placeholder={t("TRANSCRIPT_PLACEHOLDER")}
              rows={3}
              className="text-xs"
              dir={isRtl ? "rtl" : "ltr"}
              aria-invalid={Boolean(fieldError)}
              disabled={disabled || isRecording || isTranscribing}
            />

            {fieldError && (
              <p className="text-xs text-destructive">{fieldError}</p>
            )}
            {!fieldError && (
              <p className="text-xs text-muted-foreground">
                {t("TRANSCRIPT_HINT")}
              </p>
            )}
          </Field>

          <div className="flex flex-wrap items-center gap-2">
            {isMediaRecorderSupported || isSpeechSupported ? (
              <Button
                type="button"
                variant={isRecording ? "destructive" : "outline"}
                size="sm"
                className="cursor-pointer gap-1.5 text-xs"
                onClick={handleToggleRecording}
                disabled={
                  disabled || isParsing || isTranscribing || isStartingAudio
                }
                aria-pressed={isRecording}
              >
                {isRecording ? (
                  <SquareIcon className="size-3.5" aria-hidden="true" />
                ) : (
                  <MicIcon className="size-3.5" aria-hidden="true" />
                )}
                {isRecording ? t("RECORD_STOP") : t("RECORD_START")}
              </Button>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("RECORD_UNSUPPORTED")}
              </p>
            )}

            {isRecording && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className="size-1.5 animate-pulse rounded-full bg-destructive" />
                {t(recordingMode === "audio" ? "AUDIO_RECORDING" : "RECORDING")}
              </span>
            )}

            {isTranscribing && (
              <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                <LoaderCircleIcon
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
                {t("TRANSCRIBING")}
              </span>
            )}

            <Button
              type="button"
              size="sm"
              className="cursor-pointer gap-1.5 text-xs"
              onClick={() => handleParse()}
              disabled={
                disabled || isParsing || isRecording || isTranscribing
              }
            >
              {isParsing ? (
                <LoaderCircleIcon
                  className="size-3.5 animate-spin"
                  aria-hidden="true"
                />
              ) : (
                <SparklesIcon className="size-3.5" aria-hidden="true" />
              )}
              {isParsing ? t("PARSING") : t("PARSE_ACTION")}
            </Button>

            {draft && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="cursor-pointer text-xs"
                onClick={() => {
                  cancelVoiceActivity()
                  draftRef.current = null
                  setDraft(null)
                  setNotice(null)
                  setActionError(null)
                }}
                disabled={disabled || isParsing}
              >
                {t("DISCARD")}
              </Button>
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

              {isListeningForConfirmation && (
                <p
                  className="text-xs font-medium text-primary"
                  aria-live="polite"
                >
                  {t("VOICE_CONFIRMATION_LISTENING_HINT")}
                </p>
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

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  className="cursor-pointer gap-1.5 text-xs"
                  onClick={handleApply}
                  disabled={disabled}
                >
                  <CheckIcon className="size-3.5" aria-hidden="true" />
                  {t("APPLY_DRAFT")}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  )
}
