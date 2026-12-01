/**
 * @file lib/actions/products/mutations/transcribe-voice-audio.ts
 * @role Server Action that transcribes a product-entry recording with the
 *       configured Munsit/Groq provider chain and returns normalized text.
 * @inputs `formData` with an `audio` File, optional locale, categories, brands.
 * @outputs `Promise<ApiResult<{ transcript: string }>>`; returns
 *          `VOICE_AUDIO_TOO_LARGE` for recordings over 4 MiB,
 *          `VOICE_AI_NOT_CONFIGURED` when no transcription provider is configured, or
 *          `VOICE_TRANSCRIBE_FAILED` when the recording cannot be transcribed.
 */
"use server"

import { z } from "zod"

import { requirePermission } from "@/lib/actions/role/guards"
import { PERMISSIONS } from "@/lib/actions/role/types"
import type { ApiResult } from "@/lib/actions/types/utils"
import {
  getVoiceTranscriptionProviderChain,
  type VoiceTranscriptionProviderCredentials,
} from "@/lib/config/voice-ai"

import {
  VOICE_REFERENCE_LIST_MAX,
  VOICE_TRANSCRIPT_MIN_LENGTH,
} from "../schemas"
import {
  cleanShortVoiceCommandPunctuation,
  normalizeVoiceTranscript,
} from "../voice-draft"

const VOICE_AUDIO_MAX_BYTES = 4 * 1024 * 1024
const VOICE_TRANSCRIBE_TIMEOUT_MS = 15_000
const GROQ_TRANSCRIPTION_URL =
  "https://api.groq.com/openai/v1/audio/transcriptions"
const MUNSIT_TRANSCRIPTION_URL =
  "https://api.munsit.com/api/v1/audio/transcribe"

const transcriptionContextSchema = z.object({
  locale: z.enum(["ar", "en"]).default("en"),
  categories: z
    .array(z.string().trim().min(1).max(255))
    .max(VOICE_REFERENCE_LIST_MAX)
    .default([]),
  brands: z
    .array(z.string().trim().min(1).max(255))
    .max(VOICE_REFERENCE_LIST_MAX)
    .default([]),
})

const groqTranscriptionResponseSchema = z.object({
  text: z.string().trim().min(1),
})

const munsitTranscriptionResponseSchema = z.object({
  data: z.object({
    transcription: z.string().trim().min(1),
  }),
})

const TRANSCRIPTION_PROMPTS = {
  ar: "منتجات بقالة وسوبرماركت، زيت زيتون، رز، سكر، شاي، حليب، معلبات، منظفات، كيلو، غرام، لتر، علبة، كرتونة، اسم المنتج، السعر، السعر قبل الخصم، كمية المخزون، باركود، تاريخ الصلاحية، منتج مميز، عادي، التصنيف، العلامة التجارية، أحجام، نكهات، اعتمد، أعد، إلغاء.",
  en: "Grocery and supermarket products, olive oil, rice, sugar, tea, milk, canned goods, detergents, kilogram, gram, liter, pack, carton, product name, price, compare-at price, stock quantity, barcode, expiration date, featured status, regular, category, brand, sizes, flavors, variants, confirm, approve, retry, cancel.",
} as const

export async function transcribeVoiceAudio(
  formData: FormData
): Promise<ApiResult<{ transcript: string }>> {
  const denied = await requirePermission(PERMISSIONS.MANAGE_PRODUCTS)
  if (denied) return denied

  const audio = formData.get("audio")
  if (!(audio instanceof File) || audio.size === 0) {
    return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
  }
  if (audio.size > VOICE_AUDIO_MAX_BYTES) {
    return { success: false, error: "VOICE_AUDIO_TOO_LARGE" }
  }

  const context = transcriptionContextSchema.safeParse({
    locale: formData.get("locale") ?? "en",
    categories: formData.getAll("category"),
    brands: formData.getAll("brand"),
  })
  if (!context.success) {
    return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
  }

  const { locale, categories, brands } = context.data
  const providers = getVoiceTranscriptionProviderChain(locale)
  if (!providers.success) return providers

  const domainPrompt = buildDomainPrompt(locale, categories, brands)
  const hotwords = buildMunsitHotwords(locale, categories, brands)

  for (const provider of providers.data) {
    try {
      const rawTranscript =
        provider.provider === "munsit"
          ? await transcribeWithMunsit(provider, audio, locale, hotwords)
          : await transcribeWithGroq(provider, audio, locale, domainPrompt)
      const transcript = cleanShortVoiceCommandPunctuation(
        normalizeVoiceTranscript(rawTranscript),
        locale
      )
      if (transcript.length >= VOICE_TRANSCRIPT_MIN_LENGTH) {
        return { success: true, data: { transcript } }
      }

      console.error("[transcribeVoiceAudio] Provider returned an empty transcript", {
        provider: provider.provider,
      })
    } catch (error) {
      console.error("[transcribeVoiceAudio] Provider request failed", {
        provider: provider.provider,
        reason: error instanceof Error ? error.message : "unknown",
      })
    }
  }

  return { success: false, error: "VOICE_TRANSCRIBE_FAILED" }
}

function buildDomainPrompt(
  locale: "ar" | "en",
  categories: readonly string[],
  brands: readonly string[]
): string {
  const references = [...new Set([...categories, ...brands])].join(", ")
  const referencePrompt = references
    ? locale === "ar"
      ? ` أسماء التصنيفات والعلامات التجارية: ${references}.`
      : ` Category and brand names: ${references}.`
    : ""
  return `${TRANSCRIPTION_PROMPTS[locale]}${referencePrompt}`.slice(0, 1000)
}

function buildMunsitHotwords(
  locale: "ar" | "en",
  categories: readonly string[],
  brands: readonly string[]
): string {
  const fieldTerms =
    locale === "ar"
      ? [
          "اسم المنتج",
          "السعر",
          "السعر قبل الخصم",
          "كمية المخزون",
          "تاريخ الصلاحية",
          "منتج مميز",
          "التصنيف",
          "العلامة التجارية",
          "باركود",
        ]
      : [
          "product name",
          "price",
          "compare at price",
          "stock quantity",
          "expiration date",
          "featured",
          "category",
          "brand",
          "barcode",
        ]
  const references = [...new Set([...categories, ...brands])]
  return [...references.slice(0, 10), ...fieldTerms]
    .slice(0, 20)
    .join(", ")
}

async function transcribeWithMunsit(
  provider: VoiceTranscriptionProviderCredentials,
  audio: File,
  locale: "ar" | "en",
  hotwords: string
): Promise<string> {
  const requestBody = new FormData()
  requestBody.append("file", audio, audio.name)
  requestBody.append("model", provider.model)
  requestBody.append("return_timestamps", "false")
  requestBody.append("hotwords", hotwords)
  if (provider.model === "munsit-en-ar") {
    requestBody.append("language", locale)
  }

  const response = await fetch(MUNSIT_TRANSCRIPTION_URL, {
    method: "POST",
    headers: { "x-api-key": provider.apiKey },
    body: requestBody,
    signal: AbortSignal.timeout(VOICE_TRANSCRIBE_TIMEOUT_MS),
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const result: unknown = await response.json()
  const parsed = munsitTranscriptionResponseSchema.safeParse(result)
  if (!parsed.success) throw new Error("Invalid Munsit transcription response")
  return parsed.data.data.transcription
}

async function transcribeWithGroq(
  provider: VoiceTranscriptionProviderCredentials,
  audio: File,
  locale: "ar" | "en",
  prompt: string
): Promise<string> {
  const requestBody = new FormData()
  requestBody.append("file", audio, audio.name)
  requestBody.append("model", provider.model)
  requestBody.append("language", locale)
  requestBody.append("prompt", prompt)
  requestBody.append("response_format", "json")
  requestBody.append("temperature", "0")

  const response = await fetch(GROQ_TRANSCRIPTION_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${provider.apiKey}` },
    body: requestBody,
    signal: AbortSignal.timeout(VOICE_TRANSCRIBE_TIMEOUT_MS),
    cache: "no-store",
  })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)

  const result: unknown = await response.json()
  const parsed = groqTranscriptionResponseSchema.safeParse(result)
  if (!parsed.success) throw new Error("Invalid Groq transcription response")
  return parsed.data.text
}
