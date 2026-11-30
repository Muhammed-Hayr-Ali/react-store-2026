/**
 * @file components/dashboard/product/voice-product-input.tsx
 * @role Client panel for Voice Product Entry: records speech (Web Speech API) or
 *       accepts typed text, sends the transcript to `parseVoiceProductDraft`,
 *       and previews the returned draft so the admin can apply it to the form.
 *       Never submits the product form and never writes to the database.
 * @inputs `categories` / `brands` — `{ id, name, name_ar? }` lists forwarded to the
 *         AI so it can resolve ids safely; `onApply(draft)` — invoked when the
 *         admin accepts the draft; `disabled` — locks the panel while the product
 *         form is submitting.
 * @outputs Rendered panel (transcript editor, record/parse controls, draft
 *          preview with uncertain fields highlighted). Side effects: starts/stops
 *          browser speech recognition, calls the server action, shows toasts.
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
} from "lucide-react"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Field, FieldLabel } from "@/components/ui/field"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { getActionErrorKey } from "@/lib/actions/error-keys"
import { parseVoiceProductDraft } from "@/lib/actions/products"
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

type VoiceNotice = "MIC_DENIED" | "RECORD_UNSUPPORTED" | "NOT_CONFIGURED"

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
  const [isRecording, setIsRecording] = React.useState(false)
  const [transcript, setTranscript] = React.useState("")
  const [interim, setInterim] = React.useState("")
  const [isParsing, startParsing] = React.useTransition()
  const [draft, setDraft] = React.useState<VoiceProductDraft | null>(null)
  const [notice, setNotice] = React.useState<VoiceNotice | null>(null)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [fieldError, setFieldError] = React.useState<string | null>(null)

  const recognitionRef = React.useRef<SpeechRecognitionLike | null>(null)
  const isSpeechSupported = useSpeechSupport()

  // إيقاف الميكروفون عند إخفاء اللوحة أو إلغاء تركيب المكوّن
  React.useEffect(() => {
    if (!isOpen && recognitionRef.current) {
      recognitionRef.current.abort()
      recognitionRef.current = null
      setIsRecording(false)
      setInterim("")
    }
  }, [isOpen])

  React.useEffect(
    () => () => {
      recognitionRef.current?.abort()
      recognitionRef.current = null
    },
    []
  )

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

  const handleToggleRecording = () => {
    if (isRecording) {
      recognitionRef.current?.stop()
      return
    }

    const Recognition = getSpeechRecognition()
    if (!Recognition) {
      setNotice("RECORD_UNSUPPORTED")
      return
    }

    setNotice(null)
    setActionError(null)
    setFieldError(null)
    setInterim("")

    const recognition = new Recognition()
    recognition.lang = voiceLocale === "ar" ? "ar-SA" : "en-US"
    recognition.continuous = true
    recognition.interimResults = true

    recognition.onresult = (event) => {
      const finalChunks: string[] = []
      let interimText = ""

      for (let index = event.resultIndex; index < event.results.length; index += 1) {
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
      setIsRecording(false)
      setInterim("")

      if (event.error === "not-allowed" || event.error === "service-not-allowed") {
        setNotice("MIC_DENIED")
        return
      }

      setNotice("RECORD_UNSUPPORTED")
    }

    recognition.onend = () => {
      setIsRecording(false)
      setInterim("")
      recognitionRef.current = null
    }

    try {
      recognition.start()
      recognitionRef.current = recognition
      setIsRecording(true)
    } catch {
      setNotice("RECORD_UNSUPPORTED")
    }
  }

  const handleParse = () => {
    const text = transcript.trim()

    if (!text) {
      setFieldError(t("EMPTY_TRANSCRIPT"))
      return
    }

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
          setDraft(result.data)
          return
        }

        setDraft(null)

        if (result.error === "VALIDATION_ERROR") {
          setFieldError(
            tErrors(
              getActionErrorKey(result.fieldErrors?.transcript?.[0] ?? result.error)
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
  }

  const handleApply = () => {
    if (!draft) return
    onApply(draft)
    toast.success(t("APPLIED"))
  }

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

        <Button
          type="button"
          variant={isOpen ? "secondary" : "outline"}
          size="sm"
          className="shrink-0 cursor-pointer gap-1.5 text-xs"
          aria-expanded={isOpen}
          aria-controls="voice-product-entry-body"
          aria-label={t("TRIGGER_ARIA")}
          onClick={() => setIsOpen((open) => !open)}
          disabled={disabled}
        >
          <MicIcon className="size-3.5" aria-hidden="true" />
          {t("TRIGGER")}
        </Button>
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
                setTranscript(event.target.value)
                setInterim("")
                if (fieldError) setFieldError(null)
              }}
              placeholder={t("TRANSCRIPT_PLACEHOLDER")}
              rows={3}
              className="text-xs"
              dir={isRtl ? "rtl" : "ltr"}
              aria-invalid={Boolean(fieldError)}
              disabled={disabled || isRecording}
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
            {isSpeechSupported ? (
              <Button
                type="button"
                variant={isRecording ? "destructive" : "outline"}
                size="sm"
                className="cursor-pointer gap-1.5 text-xs"
                onClick={handleToggleRecording}
                disabled={disabled || isParsing}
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
                {t("RECORDING")}
              </span>
            )}

            <Button
              type="button"
              size="sm"
              className="cursor-pointer gap-1.5 text-xs"
              onClick={handleParse}
              disabled={disabled || isParsing || isRecording}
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
